import { Outlet } from 'react-router-dom'

export default function PublicLayout() {
  return (
    <div className="min-h-screen bg-white flex items-center justify-center">
      <Outlet />
    </div>
  )
}
