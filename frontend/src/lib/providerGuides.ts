export interface ProviderGuide {
  id: string;
  name: string;
  steps: string;
  mobileHandoff: string;
  linkLabel: string;
  helpUrl: string;
  verifiedAt: string;
  automation: 'guided' | 'manual';
}

export const PROVIDER_GUIDES: ProviderGuide[] = [
  { id: 'gamechanger', name: 'GameChanger', steps: 'In the mobile app, open the team, tap the gear icon, choose Schedule Sync, then use the copy or send-link option.', mobileHandoff: 'If the link only appears on your phone, text or email it to yourself, or copy it on the same device and paste it here.', linkLabel: 'GameChanger calendar sync help', helpUrl: 'https://help.gc.com/hc/en-us/articles/115005457626-Integrating-Your-Personal-Calendar', verifiedAt: '2026-12-21', automation: 'guided' },
  { id: 'sportsengine', name: 'SportsEngine', steps: 'On the web, use Sync Schedule, choose Other Calendar, then copy the link. On mobile, open Schedules or a team Schedule and tap Subscribe.', mobileHandoff: 'If mobile opens Apple or Google Calendar instead of showing a URL, use the web flow.', linkLabel: 'SportsEngine calendar help', helpUrl: 'https://help.sportsengine.com/en/articles/6311504-how-to-sync-your-team-schedule-to-a-calendar-application', verifiedAt: '2026-12-21', automation: 'guided' },
  { id: 'teamsnap', name: 'TeamSnap', steps: 'On the web, open the team schedule, choose Settings, then Sync Calendar / Export, and copy the iCal feed URL.', mobileHandoff: 'Paste the copied link here, or send it from your phone to the device with this page open.', linkLabel: 'TeamSnap calendar help', helpUrl: 'https://helpme-admin.teamsnap.com/article/2858-subscribe-to-a-team-schedule', verifiedAt: '2026-12-21', automation: 'guided' },
  { id: 'teamsideline', name: 'TeamSideline', steps: 'Open the organization calendar or division game schedule, click Subscribe, then copy the calendar URL.', mobileHandoff: 'Use a browser if the mobile app does not provide a copyable link.', linkLabel: 'TeamSideline calendar help', helpUrl: 'https://support.teamsideline.com/hc/en-us/articles/201151987-How-to-subscribe-to-a-TeamSideline-calendar-in-Google-Calendar-and-on-Android', verifiedAt: '2026-12-21', automation: 'guided' },
  { id: 'leagueapps', name: 'LeagueApps', steps: 'Open My Schedule, choose Subscribe to Calendar, then copy the link yourself. Automated access is prohibited by LeagueApps terms.', mobileHandoff: 'Manual collection only. Do not authorize an agent to automate this provider.', linkLabel: 'LeagueApps calendar help', helpUrl: 'https://support.leagueapps.com/hc/en-us/articles/360039381354-Calendar-Sync', verifiedAt: '2026-12-21', automation: 'manual' },
  { id: 'google', name: 'Google Calendar', steps: 'Open calendar settings, select Integrate calendar, then copy the Secret address in iCal format.', mobileHandoff: 'Use the iCal secret address, not the normal share link or browser URL.', linkLabel: 'Google iCal address help', helpUrl: 'https://support.google.com/calendar/answer/37648', verifiedAt: '2026-12-21', automation: 'guided' },
];

export function supportedProviderGuides(): ProviderGuide[] {
  return PROVIDER_GUIDES.filter((guide) => guide.automation === 'guided');
}
