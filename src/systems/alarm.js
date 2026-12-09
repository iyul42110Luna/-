/** Zone destruction ratio at which the alarm beacons start spinning. */
export const ALARM_RATIO = 0.5;

export function alarmState(ratio) {
  return { on: ratio >= ALARM_RATIO, litFraction: Math.min(Math.max(1 - ratio, 0), 1) };
}

export function litCount(total, litFraction) {
  return Math.round(total * litFraction);
}
