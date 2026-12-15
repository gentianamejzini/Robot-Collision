import './Legend.css';

function buildItems(scanDirection) {
  const rtl = scanDirection === 'rtl';
  return [
    { key: 'right', swatch: 'right', label: 'Moving right →', hint: rtl ? 'drives into the stack' : 'waits on the stack' },
    { key: 'left', swatch: 'left', label: 'Moving left ←', hint: rtl ? 'waits on the stack' : 'drives into the stack' },
    { key: 'current', swatch: 'current', label: 'Being processed', hint: 'current robot' },
    { key: 'stacked', swatch: 'stacked', label: 'On the stack', hint: 'waiting for a collision' },
    { key: 'colliding', swatch: 'colliding', label: 'In a collision', hint: 'health is compared' },
    { key: 'survivor', swatch: 'survivor', label: 'Survivor', hint: 'drives away, part of the answer' },
    { key: 'destroyed', swatch: 'destroyed', label: 'Destroyed', hint: 'removed from the line' },
  ];
}

export default function Legend({ scanDirection = 'ltr' }) {
  return (
    <section className="card legend" aria-labelledby="legend-title">
      <div className="card__header">
        <h2 className="card__title" id="legend-title">
          Legend
        </h2>
      </div>
      <ul className="legend__list">
        {buildItems(scanDirection).map((item) => (
          <li className="legend__item" key={item.key}>
            <span className={`legend__swatch legend__swatch--${item.swatch}`} aria-hidden="true" />
            <span className="legend__label">{item.label}</span>
            <span className="legend__hint">{item.hint}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
