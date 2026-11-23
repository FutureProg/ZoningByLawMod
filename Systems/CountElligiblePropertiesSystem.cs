using Game;
using Game.Prefabs;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;
using Trejak.ZoningByLaw.BuildingBlocks;
using Trejak.ZoningByLaw.Prefab;
using Unity.Burst;
using Unity.Collections;
using Unity.Entities;
using Unity.Jobs;
using ZoningByLaw.BuildingBlocks;

namespace Trejak.ZoningByLaw.Systems
{
    public partial class CountElligiblePropertiesSystem : GameSystemBase
    {
        public NativeQueue<Entity> byLawQueue;
        private EntityQuery _bylawsQuery;
        EntityQuery _buildingsQuery;
        private IndexBuildingsSystem _indexBuildingsSystem;
        public bool isEvaluating { get; private set; }

        // bylaw entity -> each building prefab entity it allows. Filled by the same job that counts them.
        private NativeParallelMultiHashMap<Entity, Entity> _eligibleBuildings;
        private JobHandle _evaluationHandle;

        protected override void OnCreate()
        {
            base.OnCreate();

            _bylawsQuery = GetEntityQuery(
                ComponentType.ReadWrite<ByLawZoneData>()
            );

            _buildingsQuery = GetEntityQuery(
                ComponentType.ReadOnly<BuildingData>(),
                ComponentType.ReadOnly<SpawnableBuildingData>(),
                ComponentType.ReadOnly<BuildingSpawnGroupData>(),
                ComponentType.ReadOnly<PrefabData>()
            );

            _indexBuildingsSystem = World.GetOrCreateSystemManaged<IndexBuildingsSystem>();
            byLawQueue = new NativeQueue<Entity>(Allocator.Persistent);
            _eligibleBuildings = new NativeParallelMultiHashMap<Entity, Entity>(1024, Allocator.Persistent);
            this.RequireForUpdate(_buildingsQuery);
            this.RequireForUpdate(_bylawsQuery);
        }
        protected override void OnUpdate()
        {
            if (byLawQueue.Count == 0)
            {
                this.isEvaluating = false;
                return;
            }
            this.isEvaluating = true;

            // Drop the previous results for every bylaw being re-evaluated, then make sure the map has room for
            // the worst case (every building matches every bylaw) since a parallel writer can't grow it.
            _evaluationHandle.Complete();
            var bylaws = byLawQueue.ToArray(Allocator.TempJob);
            byLawQueue.Clear();
            foreach (var bylaw in bylaws)
            {
                _eligibleBuildings.Remove(bylaw);
            }
            var buildingEntities = _buildingsQuery.ToEntityArray(Allocator.TempJob);
            int requiredCapacity = _eligibleBuildings.Count() + bylaws.Length * buildingEntities.Length;
            if (_eligibleBuildings.Capacity < requiredCapacity)
            {
                _eligibleBuildings.Capacity = requiredCapacity;
            }
            var evalParams = new BuildingBlockSystem.EvaluationParams()
            {
                objectdataLookup = SystemAPI.GetComponentLookup<ObjectData>(true),
                pollutionsThresholds = new()
                {
                    air = IndexBuildingsSystem.airThresholds,
                    ground = IndexBuildingsSystem.groundThresholds,
                    noise = IndexBuildingsSystem.noiseThresholds
                }
            };

            CountElligiblePropertiesJob elligiblePropertiesJob = new CountElligiblePropertiesJob()
            {
                evaluationParams = evalParams,
                buildingByLawPropertiesLookup = _indexBuildingsSystem.GetPropertiesLookup(),
                buildingEntities = buildingEntities,
                bylawBlockLookup = SystemAPI.GetComponentLookup<ByLawBlock>(true),
                bylawItemBufferLookup = SystemAPI.GetBufferLookup<ByLawItem>(true),
                prefabDataLookup = SystemAPI.GetComponentLookup<PrefabData>(true),
                buildingDataLookup = GetComponentLookup<BuildingData>(true),
                buildingPropertyDataLookup = GetComponentLookup<BuildingPropertyData>(true),
                objectGeometryLookup = GetComponentLookup<ObjectGeometryData>(true),
                bylaws = bylaws,
                eligibleBuildingsWriter = _eligibleBuildings.AsParallelWriter()
            };
            this.Dependency = elligiblePropertiesJob.ScheduleParallel(this.Dependency);
            bylaws.Dispose(this.Dependency);
            buildingEntities.Dispose(this.Dependency);
            _evaluationHandle = this.Dependency;
        }

        /// <summary>True while a bylaw is queued but its results haven't been computed yet.</summary>
        public bool hasPendingUpdates => byLawQueue.IsCreated && byLawQueue.Count > 0;

        /// <summary>Fills <paramref name="results"/> with the building prefabs the bylaw allows, as of the last evaluation.</summary>
        public void GetEligibleBuildings(Entity bylaw, List<Entity> results)
        {
            results.Clear();
            _evaluationHandle.Complete();
            if (_eligibleBuildings.TryGetFirstValue(bylaw, out var building, out var iterator))
            {
                do
                {
                    results.Add(building);
                } while (_eligibleBuildings.TryGetNextValue(out building, ref iterator));
            }
        }

        protected override void OnDestroy()
        {
            _evaluationHandle.Complete();
            if (_eligibleBuildings.IsCreated)
            {
                _eligibleBuildings.Dispose();
            }
            base.OnDestroy();
        }

        /// <summary>Raised whenever a bylaw is queued for re-evaluation, i.e. its constraints may have changed.</summary>
        public event Action<Entity> onByLawQueued;

        public void EnqueueUpdate(Entity byLawZoneDataEntity)
        {
            byLawQueue.Enqueue(byLawZoneDataEntity);
            onByLawQueued?.Invoke(byLawZoneDataEntity);
        }

        protected override void OnStartRunning()
        {
            base.OnStartRunning();
            byLawQueue = new NativeQueue<Entity>(Allocator.Persistent);
        }

        protected override void OnStopRunning()
        {
            base.OnStopRunning();
            byLawQueue.Dispose(this.Dependency);
        }

        [BurstCompile]
        public partial struct CountElligiblePropertiesJob : IJobEntity
        {
            [ReadOnly] public NativeArray<Entity> bylaws;
            [ReadOnly] public NativeArray<Entity> buildingEntities;
            public NativeParallelMultiHashMap<Entity, Entity>.ParallelWriter eligibleBuildingsWriter;
            public BuildingByLawPropertiesLookup buildingByLawPropertiesLookup;
            public ComponentLookup<BuildingData> buildingDataLookup;
            public ComponentLookup<BuildingPropertyData> buildingPropertyDataLookup;
            public ComponentLookup<ObjectGeometryData> objectGeometryLookup;


            public ComponentLookup<PrefabData> prefabDataLookup;

            public ComponentLookup<ByLawBlock> bylawBlockLookup;            
            public BufferLookup<ByLawItem> bylawItemBufferLookup;

            public BuildingBlockSystem.EvaluationParams evaluationParams;            

            public void Execute(Entity entity, ref ByLawZoneData bylaw, DynamicBuffer<ByLawBlockReference> blockReferences)
            {
                if (!bylaws.Contains(entity))
                {
                    return;
                }
                int elligibleCount = 0;
                foreach(Entity buildingEntity in buildingEntities)
                {
                    if (CompliesWithByLaw(bylaw, blockReferences, buildingEntity, objectGeometryLookup[buildingEntity],
                        buildingDataLookup[buildingEntity], buildingPropertyDataLookup[buildingEntity]))
                    {
                        elligibleCount += 1;
                        eligibleBuildingsWriter.Add(entity, buildingEntity);
                    }
                }
                bylaw.elligibleBuildings = elligibleCount;
            }

            private bool CompliesWithByLaw(ByLawZoneData byLaw, DynamicBuffer<ByLawBlockReference> blockRefBuffer, Entity buildingEntity, ObjectGeometryData objGeomData, 
                BuildingData buildingData, BuildingPropertyData propertyData)
            {
                if (byLaw.deleted) return false;
                bool result = true;
                PrefabData prefabData = prefabDataLookup[buildingEntity];
                BuildingByLawProperties byLawProperties = buildingByLawPropertiesLookup[prefabData];
                foreach (var blockRef in blockRefBuffer)
                {
                    var blockData = bylawBlockLookup[blockRef.block];
                    var itemData = bylawItemBufferLookup[blockRef.block];
                    foreach (var item in itemData)
                    {
                        result = result && BuildingBlockSystem.Evaluate(buildingEntity, buildingData, propertyData, byLawProperties, item, evaluationParams);
                        if (!result)
                        {
                            return false;
                        }
                    }
                }
                return true;
            }

        }
    }
}
