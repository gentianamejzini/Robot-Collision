import './Header.css';

export default function Header({ onOpenAlgorithmInfo }) {
  return (
    <header className="app-header">
      <div className="app-header__text">
        <h1 className="app-header__title">Robot Collisions</h1>
        <p className="app-header__subtitle">Interactive Algorithm Visualizer</p>
      </div>
      <button type="button" className="button app-header__button" onClick={onOpenAlgorithmInfo}>
        <span aria-hidden="true">📘</span> How the Algorithm Works
      </button>
    </header>
  );
}
