import React, {useEffect, useRef, useState} from 'react'
import createGlobe from 'cobe'

const rad = Math.PI / 180
const wrap = angle => Math.atan2(Math.sin(angle), Math.cos(angle))

export default function Globe({kind, location}) {
  const canvas = useRef(null)
  const target = useRef(location)
  const [failed, setFailed] = useState(false)

  useEffect(() => { target.current = location }, [location])
  useEffect(() => {
    const node = canvas.current
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    const space = kind === 'space'
    const heat = kind === 'global'
    let phi = 0.7, theta = 0.28, drag = null, resume = 0, last = 0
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
        phi, theta, dark: space ? 1 : 0, diffuse: 1.35, mapSamples: 13500,
        mapBrightness: space ? 4.5 : 6, scale: 1,
        baseColor: space ? [0.38,0.32,0.98] : heat ? [1,0.63,0.42] : [0.35,0.62,1],
        glowColor: space ? [0.76,0.75,1] : heat ? [1,0.85,0.73] : [0.73,0.88,1],
        markerColor: [1,0.14,0.02], markers: [],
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
            } else if (!reduce) phi += dt * 0.00018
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
  }, [kind])
  return <div className="system" aria-hidden="true">
    <div className="ring outer"/><div className="ring inner"/>
    <div className="sphere"><canvas ref={canvas} hidden={failed}/></div>
    <div className="arc"/><i className="moon"/><i className="moon tiny"/>
  </div>
}