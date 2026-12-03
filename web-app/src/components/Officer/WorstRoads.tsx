// "Worst roads" for the officer home (ROAD-QUALITY-SPEC 7.4). Reads the ratings this device
// computed for its last map view, and says so. One row per road, worst first; Not rated never
// appears. The only colour is the band bar.

import { ExternalLink } from 'lucide-react';
import { useRoadRatingStore } from '../../store/roadRatingStore';
import { useUserStore } from '../../store/userStore';
import { TIERS, rankWorst } from '../../lib/roads/roadQuality';
import { TIER_LABEL, UI_TEXT, bandName, reasonsLine, roadTitle } from '../../lib/roads/roadText';
import { ROAD_CONFIG } from '../../utils/constants';

const timeOf = (ms: number) =>
  new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });

export function WorstRoads({ limit = 10 }: { limit?: number }) {
  const rated = useRoadRatingStore((s) => s.rated);
  const updatedAt = useRoadRatingStore((s) => s.updatedAt);
  const lang = useUserStore((s) => s.prefs.voiceLanguage);
  const t = UI_TEXT[lang];
  const rows = rankWorst(rated, limit);

  return (
    <section aria-labelledby="worst-roads-title" className="mt-6">
      <h3 id="worst-roads-title" className="text-sm font-semibold text-slate-200">
        {t.worstTitle}
        {updatedAt !== null && rows.length > 0 && (
          <span className="font-normal text-slate-400">
            {' '}
            · {t.updated} {timeOf(updatedAt)}
          </span>
        )}
      </h3>
      {rows.length === 0 ? (
        <p className="mt-2 text-sm text-slate-400">{t.worstEmpty}</p>
      ) : (
        <ol className="mt-2 divide-y divide-white/10">
          {rows.map((s, i) => {
            const { tier } = TIERS[s.cls];
            const r = s.rating;
            return (
              <li key={s.key} className="flex gap-3 py-3">
                <span className="w-5 shrink-0 text-right text-sm tabular text-slate-400">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-2">
                    <p className="min-w-0 flex-1 truncate text-sm font-medium">
                      {roadTitle(s.name, s.nameHi, tier, lang)}
                      <span className="font-normal text-slate-400">
                        {' · '}
                        {TIER_LABEL[lang][tier]}
                        {r.ward && ` · ${r.ward}`}
                      </span>
                    </p>
                    <span className="inline-flex shrink-0 items-center gap-1.5 text-sm">
                      <span
                        className="inline-block h-1 w-4 rounded-full"
                        style={{ background: ROAD_CONFIG.bandColors.night[r.band] }}
                        aria-hidden
                      />
                      {bandName(r.band, lang)} · <span className="tabular">{r.score}</span>
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-2">
                    <p className="min-w-0 flex-1 text-xs text-slate-400">
                      {reasonsLine(r.reasons, lang)}
                      {r.potholes > 0 && ` · ${r.confirmed} ${t.confirmed}`}
                    </p>
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&destination=${s.mid[1]},${s.mid[0]}`}
                      target="_blank"
                      rel="noopener"
                      className="inline-flex h-11 shrink-0 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-slate-200 hover:bg-white/10"
                    >
                      {t.openRoute}
                      <ExternalLink size={12} aria-hidden />
                    </a>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
