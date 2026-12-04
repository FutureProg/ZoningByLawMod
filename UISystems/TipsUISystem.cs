namespace Trejak.ZoningByLaw.UISystems
{
    /// <summary>
    /// Exposes which one-time tips the player has seen. A new tip only needs an id on the UI side
    /// (see UI/src/mods/tips); nothing here has to change.
    /// </summary>
    public partial class TipsUISystem : ExtendedUISystemBase
    {
        private ValueBindingHelper<string[]> _seenTips;

        protected override void OnCreate()
        {
            base.OnCreate();
            _seenTips = CreateBinding("SeenTips", Mod.UserState.GetSeenTipIds());
            CreateTrigger<string>("MarkTipSeen", MarkTipSeen);
        }

        private void MarkTipSeen(string tipId)
        {
            if (Mod.UserState.MarkTipSeen(tipId))
            {
                _seenTips.Value = Mod.UserState.GetSeenTipIds();
            }
        }
    }
}
