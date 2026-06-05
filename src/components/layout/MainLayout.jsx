import { useState } from 'react'
import Sidebar         from './Sidebar'
import Header          from './Header'
import EmergencyOverlay from '../sos/EmergencyOverlay'
import PanelSOS        from '../sos/PanelSOS'
import { SosProvider, useSos } from '../../context/SosContext'

function LayoutInner({ children }) {
  const [collapsed, setCollapsed] = useState(false)
  const { wsConectado } = useSos()

  return (
    <div className="flex h-screen overflow-hidden bg-surface-50">
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed(c => !c)} />

      <div className="flex flex-col flex-1 overflow-hidden">
        <Header wsConectado={wsConectado} />
        <main className="flex-1 overflow-y-auto px-6 pt-6 pb-28 animate-fade-in">
          {children}
        </main>
      </div>

      {/* Overlay de emergencia — visible desde cualquier página */}
      <EmergencyOverlay />

      {/* Widget SOS flotante — siempre visible en esquina inferior derecha */}
      <PanelSOS />
    </div>
  )
}

export default function MainLayout({ children }) {
  return (
    <SosProvider>
      <LayoutInner>{children}</LayoutInner>
    </SosProvider>
  )
}
