import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getSupabaseServerClient } from '@/lib/supabase';
import { getStoredProgramme } from '@/lib/sports/engine';
import { liveExperiences } from '@/lib/sports/simulator';
import type { ProgrammeEvent } from '@/lib/sports/programme';

export const revalidate = 0;
type Props = { params: Promise<{ id: string }> };

async function getMatch(id: string) {
  const supabase = getSupabaseServerClient();
  if (supabase) {
    const { data } = await supabase.from('events_v2').select('id,starts_at,status,home_score,away_score,round_name,competitions_v2(id,name,slug),home_team:teams_v2!events_v2_home_team_id_fkey(id,name,slug,crest_url),away_team:teams_v2!events_v2_away_team_id_fkey(id,name,slug,crest_url)').eq('id', id).maybeSingle();
    if (data) return { kind: 'catalogue' as const, match: data as any };
  }

  const stored = await getStoredProgramme();
  const programme = stored?.programme;
  const events: ProgrammeEvent[] = programme
    ? [...programme.now, ...programme.next, ...programme.tonight, ...programme.tomorrow, ...programme.thisWeekend, ...programme.recent]
    : [];
  const event = events.find((item) => item.id === id);
  if (event) return { kind: 'programme' as const, event, generatedAt: stored?.updatedAt ?? programme?.generatedAt ?? null };

  const demo = liveExperiences().find((item) => item.event.id === id)?.event;
  if (demo) return { kind: 'demo' as const, event: demo };
  return null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const result = await getMatch(id);
  if (!result) return { title: 'Match Centre | UltraWear FC' };
  if (result.kind === 'catalogue') {
    const match = result.match;
    return { title: `${match.home_team?.name ?? 'Home'} vs ${match.away_team?.name ?? 'Away'} | UltraWear FC`, description: 'Match centre, score and match information from UltraWear FC.' };
  }
  const event = result.event;
  return { title: `${event.home?.name ?? event.home ?? 'Home'} vs ${event.away?.name ?? event.away ?? 'Away'} | UltraWear FC`, description: `Match centre for ${event.competition}.` };
}

function statusLabel(status: string) {
  const labels: Record<string, string> = {
    IN_PLAY: 'LIVE', PAUSED: 'PAUSED', FINISHED: 'FULL TIME', SCHEDULED: 'SCHEDULED',
    TIMED: 'KICK-OFF TIME CONFIRMED', POSTPONED: 'POSTPONED', SUSPENDED: 'SUSPENDED', CANCELLED: 'CANCELLED',
    live: 'LIVE', finished: 'FULL TIME', scheduled: 'SCHEDULED',
  };
  return labels[status] ?? status.replaceAll('_', ' ');
}

export default async function MatchPage({ params }: Props) {
  const { id } = await params;
  const result = await getMatch(id);
  if (!result) notFound();

  if (result.kind === 'catalogue') {
    const match = result.match;
    const live = match.status === 'IN_PLAY' || match.status === 'PAUSED';
    return <div className="page-wrap">
      <section className="match-hero">
        <p className="eyebrow">{live ? '● LIVE' : 'MATCH CENTRE'} · {match.competitions_v2?.name ?? 'Football'}</p>
        <div className="match-score">
          <Link href={match.home_team?.slug ? `/teams/${match.home_team.slug}` : '/teams'}>{match.home_team?.name ?? 'Home'}</Link>
          <strong>{match.home_score ?? '—'} <span>–</span> {match.away_score ?? '—'}</strong>
          <Link href={match.away_team?.slug ? `/teams/${match.away_team.slug}` : '/teams'}>{match.away_team?.name ?? 'Away'}</Link>
        </div>
        <p>{match.starts_at ? new Date(match.starts_at).toLocaleString(undefined, { dateStyle: 'full', timeStyle: 'short' }) : 'Time TBC'} · {statusLabel(match.status ?? 'SCHEDULED')}{match.round_name ? ` · ${match.round_name}` : ''}</p>
      </section>
      <section className="detail-section">
        <div className="section-heading"><span>01</span><h2>MATCH INFO.</h2></div>
        <div className="profile-grid">
          <div className="profile-card"><span>COMPETITION</span><strong>{match.competitions_v2?.name ?? '—'}</strong></div>
          <div className="profile-card"><span>STATUS</span><strong>{statusLabel(match.status ?? 'SCHEDULED')}</strong></div>
          <div className="profile-card"><span>KICKOFF</span><strong>{match.starts_at ? new Date(match.starts_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'TBC'}</strong></div>
        </div>
      </section>
    </div>;
  }

  const event = result.event;
  const home = typeof event.home === 'string' ? event.home : event.home?.name ?? 'Home';
  const away = typeof event.away === 'string' ? event.away : event.away?.name ?? 'Away';
  const isDemo = result.kind === 'demo' || ('provider' in event && event.provider.toLowerCase().includes('simulator'));
  const updatedAt = 'updatedAt' in event ? event.updatedAt : event.occurredAt;
  const status = event.status;
  const competition = event.competition;
  const start = 'startsAt' in event ? event.startsAt : event.occurredAt;
  const source = 'provider' in event ? event.provider : event.source.name;

  return <main className="uw-match-centre">
    <nav className="uw-match-centre__crumb"><Link href="/matches">MATCHES</Link><span>/</span><span>{competition}</span></nav>
    <section className="uw-match-centre__hero" aria-labelledby="uw-match-title">
      <div className="uw-match-centre__topline">
        <span>{competition}</span>
        <b className={status === 'IN_PLAY' || status === 'live' ? 'is-live' : ''}>{statusLabel(status)}</b>
      </div>
      <p className="uw-match-centre__eyebrow">ULTRAWEAR FC · MATCH CENTRE</p>
      <div className="uw-match-centre__scoreboard">
        <div className="uw-match-centre__team"><span>{home.slice(0, 1).toUpperCase()}</span><h1 id="uw-match-title">{home}</h1></div>
        <div className="uw-match-centre__score" aria-label={`${home} ${event.homeScore ?? 'no score'} to ${event.awayScore ?? 'no score'} ${away}`}>
          <strong>{event.homeScore ?? '—'}</strong><i>:</i><strong>{event.awayScore ?? '—'}</strong>
        </div>
        <div className="uw-match-centre__team"><span>{away.slice(0, 1).toUpperCase()}</span><h2>{away}</h2></div>
      </div>
      <p className="uw-match-centre__kickoff">{start ? new Date(start).toLocaleString(undefined, { dateStyle: 'full', timeStyle: 'short' }) : 'Kick-off time unavailable'}</p>
      {isDemo ? <p className="uw-match-centre__notice">DEMO EXPERIENCE · SIMULATED EVENT · NOT A VERIFIED REAL-WORLD SCORE</p> : null}
    </section>
    <section className="uw-match-centre__details">
      <article><span>COMPETITION</span><strong>{competition}</strong></article>
      <article><span>SPORT</span><strong>{event.sport.toUpperCase()}</strong></article>
      <article><span>EVENT STATUS</span><strong>{statusLabel(status)}</strong></article>
      <article><span>LAST SOURCE UPDATE</span><strong>{updatedAt ? new Date(updatedAt).toLocaleString() : 'Not supplied'}</strong></article>
    </section>
    <section className="uw-match-centre__integrity">
      <div><p className="uw-match-centre__eyebrow">DATA & TRUST</p><h2>Know what you’re seeing.</h2></div>
      <p>Source: <strong>{source}</strong>. {isDemo ? 'This is simulated demonstration data and must not be treated as a live result.' : 'Score and status are shown from the stored sports programme. Match events, line-ups and statistics appear only when supplied by a connected source.'}</p>
    </section>
    <div className="uw-match-centre__back"><Link href="/live">← BACK TO LIVE SPORT</Link></div>
  </main>;
}
