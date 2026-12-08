using Colossal.UI.Binding;

namespace Trejak.ZoningByLaw.UISystems
{
    /// <summary>Exposes mod settings the UI needs, and keeps them current when the player changes them.</summary>
    public partial class SettingsUISystem : ExtendedUISystemBase
    {
        private ValueBindingHelper<string> _imperialDistanceUnit;

        protected override void OnCreate()
        {
            base.OnCreate();
            _imperialDistanceUnit = CreateBinding("ImperialDistanceUnit", Mod.Setting.ImperialDistanceUnitName);
            Mod.Setting.onSettingsApplied += OnSettingsApplied;
        }

        protected override void OnDestroy()
        {
            Mod.Setting.onSettingsApplied -= OnSettingsApplied;
            base.OnDestroy();
        }

        private void OnSettingsApplied(Game.Settings.Setting setting)
        {
            _imperialDistanceUnit.Value = Mod.Setting.ImperialDistanceUnitName;
        }
    }
}
