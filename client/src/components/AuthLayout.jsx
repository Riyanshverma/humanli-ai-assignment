import { Headset } from 'lucide-react'
import DemoCredentials from './DemoCredentials'

export default function AuthLayout({ title, description, footer, children }) {
  return (
    <main className="auth-layout">
      <div className="auth-main">
        <div className="brand">
          <span className="brand-mark"><Headset aria-hidden="true" /></span>
          Helpdesk
        </div>
        <section className="auth-form" aria-labelledby="auth-title">
          <header>
            <h1 id="auth-title">{title}</h1>
            <p className="muted">{description}</p>
          </header>
          {children}
          <p className="auth-switch">{footer}</p>
        </section>
      </div>
      <aside className="auth-demo">
        <DemoCredentials />
      </aside>
    </main>
  )
}
