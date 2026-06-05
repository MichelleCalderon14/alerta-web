import { useState, useEffect } from 'react'
import { Copy, Check, Clock } from 'lucide-react'
import toast from 'react-hot-toast'

function minutosRestantes(fechaExpStr) {
  if (!fechaExpStr) return -1
  try {
    const [datePart, timePart] = fechaExpStr.split(' ')
    const [y, mo, d] = datePart.split('-').map(Number)
    const [h, mi, s] = timePart.split(':').map(Number)
    const exp  = new Date(y, mo - 1, d, h, mi, s)
    const diff = exp - Date.now()
    return diff <= 0 ? -1 : Math.ceil(diff / 60000)
  } catch { return -1 }
}

export default function CodigoBox({ codigo, fechaExpiracion }) {
  const [copied, setCopied]   = useState(false)
  const [minutos, setMinutos] = useState(() => minutosRestantes(fechaExpiracion))

  useEffect(() => {
    const id = setInterval(() => setMinutos(minutosRestantes(fechaExpiracion)), 30_000)
    return () => clearInterval(id)
  }, [fechaExpiracion])

  const handleCopy = () => {
    navigator.clipboard.writeText(codigo).then(() => {
      setCopied(true)
      toast.success(`Código ${codigo} copiado`)
      setTimeout(() => setCopied(false), 2500)
    })
  }

  if (!codigo) return null

  const expirado = minutos < 0

  return (
    <div className={`mt-3 rounded-xl border p-4 space-y-3
      ${expirado
        ? 'bg-surface-50 border-surface-200'
        : 'bg-brand-50 border-brand-200'}`}>
      <p className="text-xs font-semibold text-ink-secondary uppercase tracking-wide">
        🔑 Código de autorización
      </p>

      <div className="flex items-center gap-3">
        <code className={`flex-1 font-mono text-2xl font-bold tracking-[0.35em] px-4 py-2.5 rounded-lg border
          ${expirado
            ? 'bg-white border-surface-200 text-ink-muted'
            : 'bg-white border-brand-200 text-brand-700'}`}>
          {codigo}
        </code>
        <button onClick={handleCopy} disabled={expirado}
                className="p-2.5 rounded-lg border border-surface-200 bg-white
                           hover:bg-surface-50 transition-all disabled:opacity-40 shadow-sm">
          {copied
            ? <Check size={16} className="text-brand-600" />
            : <Copy size={16} className="text-ink-secondary" />}
        </button>
      </div>

      <div className={`flex items-center gap-1.5 text-xs font-medium
        ${expirado ? 'text-red-600' : 'text-brand-700'}`}>
        <Clock size={12} />
        {expirado
          ? 'Código expirado — el admin debe solicitar uno nuevo'
          : `Válido por ${minutos} min · expira: ${fechaExpiracion}`}
      </div>
    </div>
  )
}
