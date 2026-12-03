import { fairValue, type DcfInsight, type FairValueInput } from '@/lib/fair-value'
import { AAA_YIELD, DISCOUNT_RATE, VALUATION_TUNED_ON } from '@/lib/valuation-config'
import { FairValueScale } from './FairValueScale'
import type { AltmanResult } from '@/lib/solidity'
import { InfoTip } from './InfoTip'
import styles from './FairValueCard.module.css'

type Tone = 'gain' | 'loss' | 'flat'

function Tile({ label, value, tone, tip }: { label: string; value: string; tone: Tone; tip: React.ReactNode }) {
  return (
    <div className={`${styles.tile} ${styles[tone]}`}>
      <span className={styles.tileLabel}>
        {label}
        {tip}
      </span>
      <span className={styles.tileValue}>{value}</span>
    </div>
  )
}

const ALTMAN_TEXT = { safe: ['Basso', 'rischio di fallimento.'], grey: ['Incerto', 'rischio: zona grigia.'], distress: ['Alto', 'rischio di difficoltà finanziarie.'] } as const

function AltmanBlock({ altman }: { altman: AltmanResult }) {
  const tone: Tone = altman.zone === 'safe' ? 'gain' : altman.zone === 'grey' ? 'flat' : 'loss'
  const [strong, rest] = ALTMAN_TEXT[altman.zone as keyof typeof ALTMAN_TEXT] ?? ALTMAN_TEXT.grey
  return (
    <div className={styles.metric}>
      <Tile
        label="Altman Z-Score"
        value={altman.score.toFixed(2)}
        tone={tone}
        tip={
          <InfoTip label="Cos’è l’Altman Z-Score" source="Bilanci annuali (Finnhub) e capitalizzazione di mercato" formula="1,2·(capitale circolante/attivo) + 1,4·(utili non distribuiti/attivo) + 3,3·(EBIT/attivo) + 0,6·(capitalizzazione/debiti) + 1,0·(ricavi/attivo). Sopra 2,99 zona sicura, sotto 1,81 zona di rischio">
            <strong>Altman Z-Score</strong>
            <span>Misura la solidità finanziaria di un’azienda. Più è alto, più è lontano il rischio di fallimento.</span>
            <span>Pensato per aziende industriali: per banche e assicurazioni va letto con cautela.</span>
          </InfoTip>
        }
      />
      <p className={styles.caption}>
        <strong>{strong}</strong> {rest}
      </p>
    </div>
  )
}

const money = (v: number) => v.toFixed(2)

function impliedText({ pct, bound, historicalPct }: DcfInsight['impliedGrowth']) {
  const history = `Utili degli ultimi 5 anni: ${historicalPct.toFixed(1)}% annuo.`
  if (bound === 'below') return `Anche senza crescita il flusso di cassa vale più del prezzo. ${history}`
  if (bound === 'above') return `Il prezzo richiede una crescita dei flussi di cassa oltre il ${pct.toFixed(0)}% annuo per 10 anni. ${history}`
  return `Il prezzo richiede una crescita dei flussi di cassa del ${pct.toFixed(1)}% annuo per 10 anni. ${history}`
}

function DcfBlock({ dcf, price }: { dcf: DcfInsight; price: number }) {
  const cases = [
    ['Prudente', dcf.scenarios.bear],
    ['Base', dcf.scenarios.base],
    ['Ottimista', dcf.scenarios.bull],
  ] as const
  return (
    <div className={styles.dcf}>
      <h3 className={styles.dcfTitle}>
        Flussi di cassa in tre scenari
        <InfoTip
          label="Come sono calcolati gli scenari"
          source="Stessi dati del valore equo (Finnhub)"
          formula="Base: crescita e sconto del modello. Prudente: crescita dimezzata, sconto +1 punto, crescita finale 1,5%. Ottimista: crescita ×1,25, sconto −0,5 punti, crescita finale 3%"
        >
          <strong>Tre scenari</strong>
          <span>Mostrano quanto cambia il valore dei flussi di cassa se le ipotesi sono più prudenti o più ottimiste. Non entrano nell’intervallo del valore equo.</span>
          <span>La crescita richiesta dal prezzo è quella che rende il valore base uguale al prezzo di oggi.</span>
        </InfoTip>
      </h3>
      <ul className={styles.dcfCases}>
        {cases.map(([label, value]) => (
          <li key={label} data-scenario={label}>
            <span>{label}</span>
            <strong>${money(value)}</strong>
            <span className={value >= price ? styles.dcfAbove : styles.dcfBelow}>{value >= price ? 'sopra' : 'sotto'} il prezzo</span>
          </li>
        ))}
      </ul>
      <p className={styles.caption}>{impliedText(dcf.impliedGrowth)}</p>
    </div>
  )
}

export function FairValueCard({ input, altman = null, embedded = false }: { input: FairValueInput; altman?: AltmanResult | null; embedded?: boolean }) {
  const result = fairValue(input)
  if (!result && !altman) return null
  const tone: Tone | null = result ? (!result.reliable || result.premiumPct === null || Math.abs(result.premiumPct) < 5 ? 'flat' : result.premiumPct >= 0 ? 'loss' : 'gain') : null

  return (
    <section className={`${styles.card} ${embedded ? styles.embedded : ''}`} aria-label="Valore equo e solidità">
      <div className={styles.grid}>
        {result && tone && (
          <div className={styles.metric}>
            <Tile
              label="Valore equo"
              value={`${money(result.low)}–${money(result.high)}`}
              tone={tone}
              tip={
                <InfoTip
                  label="Come è calcolato il valore equo"
                  source="Finnhub (utile per azione, patrimonio per azione, flusso di cassa libero, crescita degli utili a 5 anni)"
                  formula="Graham: √(22,5 × utile × patrimonio) · utile × (8,5 + 2 × crescita) × 4,4 ÷ rendimento AAA · Lynch: utile × (crescita + dividendo) · flussi di cassa liberi scontati a 10 anni"
                >
                  <strong>Valore equo</strong>
                  <span>È un intervallo: il valore più basso e quello più alto che danno i metodi classici, applicati solo quando i dati sono adatti.</span>
                  <span>Se i metodi danno risultati molto diversi (il più alto è più del doppio del più basso) la stima è poco affidabile e l’app non dice se il prezzo è alto o basso.</span>
                </InfoTip>
              }
            />
            <p className={styles.caption}>
              {result.reliable && result.premiumPct !== null ? (
                tone === 'flat' ? (
                  <>
                    Il prezzo attuale {input.price.toFixed(2)} è <strong>vicino al centro</strong> ({money(result.median)}).
                  </>
                ) : (
                  <>
                    Il prezzo attuale {input.price.toFixed(2)} è <strong>{Math.abs(result.premiumPct).toFixed(2)}% {result.premiumPct >= 0 ? 'sopra' : 'sotto'}</strong> il centro ({money(result.median)}).
                  </>
                )
              ) : (
                <>
                  <strong>Stima poco affidabile:</strong> i modelli discordano. Centro {money(result.median)}, ma nessun giudizio sopra o sotto.
                </>
              )}
            </p>
            <FairValueScale models={result.models} low={result.low} high={result.high} price={input.price} reliable={result.reliable} />
          </div>
        )}
        {altman && <AltmanBlock altman={altman} />}
      </div>
      {result?.dcf && <DcfBlock dcf={result.dcf} price={input.price} />}
      {result && (
        <details className={styles.details}>
          <summary>Come si arriva a questa stima</summary>
          <ul className={styles.models}>
            {result.models.map((m) => (
              <li key={m.key}>
                <span>{m.label}</span>
                <span>${money(m.value)}</span>
              </li>
            ))}
          </ul>
          {result.excluded.length > 0 && (
            <ul className={styles.excluded}>
              {result.excluded.map((m) => (
                <li key={m.key}>
                  <span>{m.label}</span>
                  <span>{m.reason}</span>
                </li>
              ))}
            </ul>
          )}
          <p className={styles.params}>
            Parametri tarati il {VALUATION_TUNED_ON}: sconto {Math.round(DISCOUNT_RATE * 100)}%, rendimento AAA {AAA_YIELD}%.
          </p>
        </details>
      )}
    </section>
  )
}
