using Colossal;
using Colossal.IO.AssetDatabase;
using Game.Modding;
using Game.Settings;
using System.Collections.Generic;

namespace Trejak.ZoningByLaw
{
    /// <summary>Distance unit the mod's UI uses when the game is set to Imperial units.</summary>
    public enum ImperialDistanceUnit
    {
        Yards,
        Feet,
    }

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
        public string ImperialDistanceUnitName => ImperialDistanceUnit == ImperialDistanceUnit.Feet ? "ft" : "yd";

        public override void SetDefaults()
        {
            ImperialDistanceUnit = ImperialDistanceUnit.Yards;
        }
    }

    public class LocaleEN : IDictionarySource
    {
        private readonly Setting m_Setting;
        public LocaleEN(Setting setting)
        {
            m_Setting = setting;
        }

        public IEnumerable<KeyValuePair<string, string>> ReadEntries(IList<IDictionaryEntryError> errors, Dictionary<string, int> indexCounts)
        {
            return new Dictionary<string, string>
            {
                { m_Setting.GetSettingsLocaleID(), "Zoning ByLaw" },
                { m_Setting.GetOptionTabLocaleID(Setting.kSection), "Main" },

                { m_Setting.GetOptionGroupLocaleID(Setting.kUnitsGroup), "Units" },

                { m_Setting.GetOptionLabelLocaleID(nameof(Setting.ImperialDistanceUnit)), "Imperial distance unit" },
                { m_Setting.GetOptionDescLocaleID(nameof(Setting.ImperialDistanceUnit)), "Whether distances such as heights and setbacks are shown in yards or feet when the game's unit system is set to Imperial. Metric players always see metres. Saved by-laws are not affected." },

                { m_Setting.GetEnumValueLocaleID(ImperialDistanceUnit.Yards), "Yards" },
                { m_Setting.GetEnumValueLocaleID(ImperialDistanceUnit.Feet), "Feet" },
            };
        }

        public void Unload()
        {
        }
    }
}
