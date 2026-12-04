using System;
using System.Linq;
using Colossal.IO.AssetDatabase;
using Game.Modding;

namespace Trejak.ZoningByLaw
{
    /// <summary>
    /// Per-player state that persists across all cities. Saved like mod settings, but not shown in
    /// the options menu.
    /// </summary>
    [FileLocation("ModsSettings/ZoningByLaw/UserState")]
    public class UserState : ModSetting
    {
        private const char Separator = ',';

        public UserState(IMod mod) : base(mod)
        {
        }

        /// <summary>Comma-separated ids of the one-time tips this player has dismissed.</summary>
        public string SeenTips { get; set; } = string.Empty;

        public string[] GetSeenTipIds()
        {
            return (SeenTips ?? string.Empty).Split(new[] { Separator }, StringSplitOptions.RemoveEmptyEntries);
        }

        /// <summary>Records and saves a tip as seen.</summary>
        /// <returns>False if it was already recorded.</returns>
        public bool MarkTipSeen(string tipId)
        {
            var seen = GetSeenTipIds();
            if (seen.Contains(tipId))
            {
                return false;
            }
            SeenTips = string.Join(Separator.ToString(), seen.Append(tipId));
            ApplyAndSave();
            return true;
        }

        public override void SetDefaults()
        {
            SeenTips = string.Empty;
        }
    }
}
