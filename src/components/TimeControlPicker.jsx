import "./TimeControlPicker.css";

const groups = [
  ["Bullet", ["1+0", "2+1"]],
  ["Blitz", ["3+0", "3+2", "5+0"]],
  ["Rapid", ["10+0", "15+10", "30+0"]],
];

export default function TimeControlPicker({ value, onChange, disabled }) {
  const [minutes, seconds] = value.split("+").map(Number);

  return (
    <fieldset className="time-picker" disabled={disabled}>
      <legend>Time control</legend>
      {groups.map(([group, choices]) => (
        <div className="time-group" key={group} role="group" aria-label={group}>
          <span>{group}</span>
          <div className="time-choices">
            {choices.map((key) => (
              <label key={key}>
                <input
                  type="radio"
                  name="time-control"
                  value={key}
                  checked={value === key}
                  onChange={() => onChange(key)}
                />
                <span>{key}</span>
              </label>
            ))}
          </div>
        </div>
      ))}
      <small aria-live="polite">
        {minutes} {minutes === 1 ? "minute" : "minutes"} per player ·{" "}
        {seconds ? "+" + seconds + " s per timed move" : "No increment"}
      </small>
    </fieldset>
  );
}
