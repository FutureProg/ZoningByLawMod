using Colossal.IO.AssetDatabase;
using Game.Modding;
using Game.Settings;

namespace Trejak.ZoningByLaw
{
    /// <summary>Distance unit the mod's UI uses when the game is set to Imperial units.</summary>
    public enum ImperialDistanceUnit
    {
        Yards,
        Feet,
    }

    /// <remarks>
    /// Option labels live in Locale/*.json under the game's generated ids, e.g.
    /// Options.OPTION[ZoningByLaw.Trejak.ZoningByLaw.Mod.Setting.ImperialDistanceUnit]. The first part is the
    /// assembly name, so keep the keys in step if it is renamed.
    /// </remarks>
    [FileLocation("ModsSettings/ZoningByLaw/Settings")]
    [SettingsUIGroupOrder(kUnitsGroup)]
    [SettingsUIShowGroupName(kUnitsGroup)]
    public class Setting : ModSetting
    {
        public const string kSection = "Main";
        public const string kUnitsGroup = "Units";

        public Setting(IMod mod) : base(mod)
        {
        }

        /// <summary>
        /// Only affects how distances are displayed; by-laws always store metres. Defaults to yards, which is
        /// what the game itself uses for Imperial units.
        /// </summary>
        [SettingsUISection(kSection, kUnitsGroup)]
        [SettingsUIDisableByCondition(typeof(Setting), nameof(IsMetricUnitSystem))]
        public ImperialDistanceUnit ImperialDistanceUnit { get; set; } = ImperialDistanceUnit.Yards;

        /// <summary>True when the game is set to Metric, where this option has no effect.</summary>
        public static bool IsMetricUnitSystem()
        {
            return Mod.GameMeasurementUnitSystem == InterfaceSettings.UnitSystem.Metric;
        }

        /// <summary>The UI's short name for the unit: "yd" or "ft".</summary>
        [SettingsUIHidden]
        public string ImperialDistanceUnitName => ImperialDistanceUnit == ImperialDistanceUnit.Feet ? "ft" : "yd";

        public override void SetDefaults()
        {
            ImperialDistanceUnit = ImperialDistanceUnit.Yards;
        }
    }
}
