import { useState } from 'react'
import { Bell, Camera, ChevronRight, Database, ShieldCheck, SlidersHorizontal } from 'lucide-react'
import { PageHeader } from './components/PageHeader'

export function Settings({ onNotice }: { onNotice: (message: string) => void }) {
  const [notifications, setNotifications] = useState(true)
  return <div className="page-view"><PageHeader eyebrow="PREFERENCES" title="Settings" description="Manage your workspace and camera preferences." />
    <section className="settings-panel"><div className="settings-group-title">WORKSPACE</div><button className="settings-row"><span className="settings-icon"><Camera size={17} /></span><span><b>Camera settings</b><small>Manage pond cameras and video quality</small></span><ChevronRight size={16} /></button><button className="settings-row"><span className="settings-icon"><SlidersHorizontal size={17} /></span><span><b>Detection preferences</b><small>Species and measurement units</small></span><ChevronRight size={16} /></button><button className="settings-row"><span className="settings-icon"><Database size={17} /></span><span><b>Data management</b><small>Retention and export preferences</small></span><ChevronRight size={16} /></button>
      <div className="settings-group-title separated">NOTIFICATIONS & SECURITY</div><div className="settings-row"><span className="settings-icon"><Bell size={17} /></span><span><b>Email notifications</b><small>Get notified when analysis is complete</small></span><button className={`toggle ${notifications ? 'on' : ''}`} aria-label="Toggle email notifications" onClick={() => { setNotifications(!notifications); onNotice('Notification preference updated') }}><i /></button></div><button className="settings-row"><span className="settings-icon"><ShieldCheck size={17} /></span><span><b>Account security</b><small>Password and access control</small></span><ChevronRight size={16} /></button>
    </section>
  </div>
}
