using System.Collections.Generic;
using Game.Prefabs;
using Game.UI;
using Game.UI.InGame;
using Trejak.ZoningByLaw.Prefab;
using Trejak.ZoningByLaw.Systems;
using Unity.Entities;

namespace Trejak.ZoningByLaw.UISystems
{
    /// <summary>
    /// Shows the building prefabs that the currently selected bylaw allows in the building preview
    /// popup. The matches come from <see cref="CountElligiblePropertiesSystem"/>; this system only turns
    /// them into UI rows while the popup is open.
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
        private CountElligiblePropertiesSystem _countSystem;
        private readonly List<Entity> _matches = new List<Entity>();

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
            // The eligible count job also records which buildings matched, so the list comes from there.
            // Every edit to a bylaw's constraints re-queues that job, which is our change signal too.
            _countSystem = World.GetOrCreateSystemManaged<CountElligiblePropertiesSystem>();
            _countSystem.onByLawQueued += OnByLawChanged;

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
            // Wait for queued bylaws to be evaluated so we never show stale results.
            if (!_dirty || !_isOpen.Value || _countSystem.hasPendingUpdates)
            {
                return;
            }
            _dirty = false;
            _buildings.Value = BuildList();
        }

        private BuildingPreviewItem[] BuildList()
        {
            if (_byLaw == Entity.Null)
            {
                return new BuildingPreviewItem[0];
            }
            _countSystem.GetEligibleBuildings(_byLaw, _matches);
            var results = new BuildingPreviewItem[_matches.Count];
            for (int i = 0; i < _matches.Count; i++)
            {
                results[i] = ToPreviewItem(_matches[i]);
            }
            return results;
        }

        private BuildingPreviewItem ToPreviewItem(Entity building)
        {
            var buildingData = EntityManager.GetComponentData<BuildingData>(building);
            bool indexed = _indexBuildingsSystem.TryGetProperties(EntityManager.GetComponentData<PrefabData>(building), out var properties);
            // Some prefabs are never indexed, so take their height from the geometry instead
            float height = indexed ? properties.buildingHeight
                : EntityManager.HasComponent<ObjectGeometryData>(building)
                    ? EntityManager.GetComponentData<ObjectGeometryData>(building).m_Size.y
                    : 0f;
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
                height = height,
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
