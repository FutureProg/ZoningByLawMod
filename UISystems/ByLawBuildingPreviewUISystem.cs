using System.Collections.Generic;
using Colossal.Entities;
using Game.Prefabs;
using Game.UI;
using Game.UI.InGame;
using Trejak.ZoningByLaw.BuildingBlocks;
using Trejak.ZoningByLaw.Prefab;
using Trejak.ZoningByLaw.Systems;
using Unity.Collections;
using Unity.Entities;
using ZoningByLaw.BuildingBlocks;

namespace Trejak.ZoningByLaw.UISystems
{
    /// <summary>
    /// Builds the list of building prefabs that the currently selected bylaw allows, for the
    /// building preview popup. The list is only built while the popup is open, and is rebuilt
    /// whenever the selected bylaw changes.
    /// </summary>
    public partial class ByLawBuildingPreviewUISystem : ExtendedUISystemBase
    {
        public struct BuildingPreviewItem
        {
            public Entity entity;
            public string prefabName;
            public string titleId;
            public string thumbnail;
            public int lotWidth;
            public int lotDepth;
            public float height;
            public string zoneName;
            public bool isResidential;
            public bool isCommercial;
            public bool isOffice;
            public bool isIndustry;
            public int density;
        }

        private PrefabSystem _prefabSystem;
        private PrefabUISystem _prefabUISystem;
        private IndexBuildingsSystem _indexBuildingsSystem;
        private EntityQuery _buildingsQuery;

        private ValueBindingHelper<bool> _isOpen;
        private ValueBindingHelper<BuildingPreviewItem[]> _buildings;

        private Entity _byLaw = Entity.Null;
        private bool _dirty;

        protected override void OnCreate()
        {
            base.OnCreate();
            _prefabSystem = World.GetOrCreateSystemManaged<PrefabSystem>();
            _prefabUISystem = World.GetOrCreateSystemManaged<PrefabUISystem>();
            _indexBuildingsSystem = World.GetOrCreateSystemManaged<IndexBuildingsSystem>();
            // Every edit to a bylaw's constraints re-queues its eligible count, so that's our change signal too.
            World.GetOrCreateSystemManaged<CountElligiblePropertiesSystem>().onByLawQueued += OnByLawChanged;

            _buildingsQuery = GetEntityQuery(
                ComponentType.ReadOnly<BuildingData>(),
                ComponentType.ReadOnly<SpawnableBuildingData>(),
                ComponentType.ReadOnly<BuildingSpawnGroupData>(),
                ComponentType.ReadOnly<PrefabData>()
            );

            _isOpen = CreateBinding("IsBuildingPreviewOpen", false);
            _buildings = CreateBinding("BuildingPreviewList", new BuildingPreviewItem[0]);
            CreateTrigger<bool>("SetBuildingPreviewOpen", SetOpen);
        }

        /// <summary>Called by the config panel when the selected bylaw changes.</summary>
        public void SetByLaw(Entity byLaw)
        {
            if (byLaw == _byLaw)
            {
                return;
            }
            _byLaw = byLaw;
            _dirty = true;
            if (byLaw == Entity.Null)
            {
                SetOpen(false);
            }
        }

        private void OnByLawChanged(Entity byLaw)
        {
            if (byLaw == _byLaw)
            {
                _dirty = true;
            }
        }

        private void SetOpen(bool open)
        {
            _isOpen.Value = open;
            if (open)
            {
                _dirty = true;
            }
            else
            {
                _buildings.Value = new BuildingPreviewItem[0];
            }
        }

        protected override void OnUpdate()
        {
            base.OnUpdate();
            if (!_dirty || !_isOpen.Value)
            {
                return;
            }
            _dirty = false;
            _buildings.Value = BuildList();
        }

        private BuildingPreviewItem[] BuildList()
        {
            if (_byLaw == Entity.Null ||
                !EntityManager.TryGetComponent<ByLawZoneData>(_byLaw, out var byLawData) ||
                byLawData.deleted ||
                !EntityManager.HasBuffer<ByLawBlockReference>(_byLaw))
            {
                return new BuildingPreviewItem[0];
            }

            // Gather the bylaw's constraints up front so the per-building loop is just evaluation.
            var items = new List<ByLawItem>();
            foreach (var blockRef in EntityManager.GetBuffer<ByLawBlockReference>(_byLaw, true))
            {
                if (!EntityManager.HasBuffer<ByLawItem>(blockRef.block))
                {
                    continue;
                }
                foreach (var item in EntityManager.GetBuffer<ByLawItem>(blockRef.block, true))
                {
                    items.Add(item);
                }
            }

            EntityManager.CompleteDependencyBeforeRO<ObjectData>();
            var evalParams = new BuildingBlockSystem.EvaluationParams()
            {
                objectdataLookup = GetComponentLookup<ObjectData>(true),
                pollutionsThresholds = new()
                {
                    air = IndexBuildingsSystem.airThresholds,
                    ground = IndexBuildingsSystem.groundThresholds,
                    noise = IndexBuildingsSystem.noiseThresholds
                }
            };

            var results = new List<BuildingPreviewItem>();
            using var buildings = _buildingsQuery.ToEntityArray(Allocator.Temp);
            foreach (var building in buildings)
            {
                var prefabData = EntityManager.GetComponentData<PrefabData>(building);
                if (!_indexBuildingsSystem.TryGetProperties(prefabData, out var properties))
                {
                    continue;
                }
                var buildingData = EntityManager.GetComponentData<BuildingData>(building);
                EntityManager.TryGetComponent<BuildingPropertyData>(building, out var propertyData);

                bool complies = true;
                foreach (var item in items)
                {
                    if (!BuildingBlockSystem.Evaluate(building, buildingData, propertyData, properties, item, evalParams))
                    {
                        complies = false;
                        break;
                    }
                }
                if (!complies)
                {
                    continue;
                }

                results.Add(ToPreviewItem(building, buildingData, properties));
            }
            return results.ToArray();
        }

        private BuildingPreviewItem ToPreviewItem(Entity building, BuildingData buildingData, BuildingByLawProperties properties)
        {
            var prefab = _prefabSystem.GetPrefab<PrefabBase>(building);
            _prefabUISystem.GetTitleAndDescription(building, out var titleId, out _);
            var spawnable = EntityManager.GetComponentData<SpawnableBuildingData>(building);
            string zoneName = spawnable.m_ZonePrefab != Entity.Null
                ? _prefabSystem.GetPrefabName(spawnable.m_ZonePrefab)
                : string.Empty;

            return new BuildingPreviewItem()
            {
                entity = building,
                prefabName = prefab.name,
                titleId = titleId,
                thumbnail = ImageSystem.GetThumbnail(prefab),
                lotWidth = buildingData.m_LotSize.x,
                lotDepth = buildingData.m_LotSize.y,
                height = properties.buildingHeight,
                zoneName = zoneName,
                isResidential = properties.isResidential,
                isCommercial = properties.isCommercial,
                isOffice = properties.isOffice,
                isIndustry = properties.isIndustry,
                density = (int)properties.buildingDensity
            };
        }
    }
}
