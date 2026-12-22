import { knowsHours, weekdayName, type Hours } from '../../lib/hours'
import { Fold } from '../place/Fold'
import { GoogleName } from './GoogleMapsLink'

/** Google asks that its name stays as written beside anything it supplies. */
export const FromGoogle = () => <p className="text-sm text-muted">Hours from <GoogleName /></p>

/** The week's opening hours. The day given, such as a plan's, stands out. */
export function PlaceHours({ hours, date }: { hours: Hours; date: string }) {
  if (!knowsHours(hours) || !hours.text.length) return null
  const today = weekdayName(date)
  return (
    <Fold title="Opening hours">
      <table className="w-full">
        <tbody>
          {hours.text.map((line) => {
            const at = line.indexOf(':')
            const day = line.slice(0, at)
            return (
              <tr key={line} className={`align-top ${day === today ? 'font-semibold' : ''}`}>
                <th scope="row" className={`w-32 py-1 pr-4 text-left ${day === today ? '' : 'font-normal'}`}>{day}</th>
                <td className="py-1">{line.slice(at + 1).trim()}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <FromGoogle />
    </Fold>
  )
}
