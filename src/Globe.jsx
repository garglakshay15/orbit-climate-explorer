import React, {useEffect, useRef, useState} from 'react'
import createGlobe from 'cobe'

const rad = Math.PI / 180
const wrap = angle => Math.atan2(Math.sin(angle), Math.cos(angle))

export default function Globe({location}) {
  const canvas = useRef(null)
  const target = useRef(location)
  const [failed, setFailed] = useState(false)

  useEffect(() => { target.current = location }, [location])
  useEffect(() => {
    const node = canvas.current
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    let phi = 1.5 * Math.PI - target.current[1] * rad, theta = target.current[0] * rad, drag = null, resume = 0, last = 0
    const start = e => {
      node.setPointerCapture(e.pointerId)
      drag = [e.clientX, e.clientY, phi, theta]
    }
    const move = e => {
      if (!drag) return
      phi = drag[2] + (e.clientX - drag[0]) * 0.012
      theta = Math.max(-1.35, Math.min(1.35, drag[3] + (e.clientY - drag[1]) * 0.01))
    }
    const end = () => { drag = null; resume = performance.now() + 1200 }
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5)
    let globe
    try {
      if (!window.WebGLRenderingContext) throw Error()
      globe = createGlobe(node, {
        devicePixelRatio: ratio, width: node.clientWidth * ratio, height: node.clientHeight * ratio,
        phi, theta, dark: 0, diffuse: 1.35, mapSamples: 8000,
        mapBrightness: 4, scale: 1,
        baseColor: [0.58,0.65,0.61],
        glowColor: [0.92,0.94,0.92],
        markerColor: [0.07,0.42,0.41], markers: [],
        onRender(state) {
          const now = performance.now()
          const dt = Math.min(55, now - last)
          last = now
          const city = target.current
          if (!drag && now > resume) {
            if (city) {
              const ease = reduce ? 1 : 1 - Math.exp(-dt / 210)
              phi += wrap(1.5 * Math.PI - city[1] * rad - phi) * ease
              theta += (city[0] * rad - theta) * ease
            }
          }
          state.width = node.width
          state.height = node.height
          state.phi = phi
          state.theta = theta
          state.markers = city ? [{location:city, size:0.11}] : []
        }
      })
    } catch { setFailed(true); return }
    node.addEventListener('pointerdown', start)
    node.addEventListener('pointermove', move)
    node.addEventListener('lostpointercapture', end)
    return () => {
      globe.destroy()
      node.removeEventListener('pointerdown', start)
      node.removeEventListener('pointermove', move)
      node.removeEventListener('lostpointercapture', end)
    }
  }, [])
  return <div className="system" aria-hidden="true">
    <div className="sphere"><canvas ref={canvas} hidden={failed}/></div>
  </div>
}