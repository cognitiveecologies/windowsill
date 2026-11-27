import { NavLink } from 'react-router-dom';

const TABS = [
  { to: '/', label: 'Greenhouse', end: true },
  { to: '/watering', label: 'Watering list', end: false },
  { to: '/circles', label: 'Circles', end: false },
  { to: '/settings', label: 'Settings', end: false },
];

export function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="shell">
      <header className="masthead">
        <h1>The Windowsill</h1>
        <span className="subtitle">a little greenhouse for keeping in touch</span>
      </header>
      <nav className="tabs">
        {TABS.map((tab) => (
          <NavLink key={tab.to} to={tab.to} end={tab.end} className={({ isActive }) => (isActive ? 'active' : '')}>
            {tab.label}
          </NavLink>
        ))}
      </nav>
      {children}
    </div>
  );
}
