import React, {useEffect, useRef, useState} from 'react'
import createGlobe from 'cobe'

const rad = Math.PI / 180
const wrap = angle => Math.atan2(Math.sin(angle), Math.cos(angle))
const earthView = [18, 0]
const view = location => [1.5*Math.PI-location[1]*rad,location[0]*rad]

export default function Globe({location}) {
  const canvas = useRef(null)
  const target = useRef(location)
  const [failed, setFailed] = useState(false)

  useEffect(() => { target.current = location }, [location])
  useEffect(() => {
    const node = canvas.current
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    let [phi,theta] = view(target.current||earthView)
    let drag = null, resume = 0, last = 0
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
        devicePixelRatio: ratio, width: Math.round(node.clientWidth * ratio), height: Math.round(node.clientHeight * ratio),
        phi, theta, dark: 1, diffuse: 1.2, mapSamples: 14000,
        mapBrightness: 5.5, scale: 1,
        baseColor: [0.12,0.26,0.30],
        glowColor: [0.89,0.93,0.91],
        markerColor: [1,0.45,0.12], markers: target.current?[{location:target.current,size:0.10}]:[],
        onRender(state) {
          const now = performance.now()
          const dt = Math.min(55, now - last)
          last = now
          const city = target.current
          if (!drag && now > resume) {
            const [goalPhi,goalTheta] = view(city||earthView)
            const ease = motion.matches ? 1 : 1 - Math.exp(-dt / 210)
            phi += wrap(goalPhi - phi) * ease
            theta += (goalTheta - theta) * ease
          }
          state.width = Math.round(node.clientWidth * ratio)
          state.height = Math.round(node.clientHeight * ratio)
          state.phi = phi
          state.theta = theta
          state.markers = city ? [{location:city, size:0.10}] : []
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
  return <div className="system globe-frame" role="img" aria-label={location?'Earth globe with selected city marker':'Earth globe'}>
    <div className="sphere"><canvas ref={canvas} hidden={failed} aria-hidden="true"/></div>
    {failed&&<div className="globe-unavailable">Earth<br/><small>WebGL unavailable</small></div>}
  </div>
}

export function OrbitalLens({year}) {
  return <div className="system orbital-lens">
    <svg viewBox="0 0 170 170" role="img" aria-label="Orbital lens, illustrative planetary orbits, not to scale">
      <circle cx="85" cy="85" r="84" fill="#102536"/>
      <circle cx="85" cy="85" r="79" stroke="#628095" strokeWidth=".65" fill="none"/>
      {[30,49,67].map(r=><circle key={r} cx="85" cy="85" r={r} stroke="#8299A6" strokeOpacity=".7" strokeWidth=".8" fill="none"/>)}
      <circle key={year} className="lens-pulse" cx="85" cy="85" r="20" stroke="#E5C28E" strokeWidth="1.1" fill="none"/>
      <circle cx="85" cy="85" r="7" fill="#EBD4A8"/>
      <path d="M85 72V98M72 85H98" stroke="#EBD4A8" strokeWidth=".7" strokeLinecap="round"/>
      <g className="lens-orbit lens-orbit-inner"><circle cx="111" cy="70" r="3.4" fill="#EBD4A8"/></g>
      <g className="lens-orbit lens-orbit-middle"><circle cx="50.35" cy="119.65" r="4.5" fill="#94C5D0"/></g>
      <g className="lens-orbit lens-orbit-outer"><circle cx="45.62" cy="30.80" r="3.6" fill="#D78F6E"/></g>
      <text x="85" y="158" textAnchor="middle" fill="#C8D2D5" fontSize="7" fontFamily="JetBrains Mono, monospace" letterSpacing=".45">ORBITAL LENS</text>
      <text x="85" y="164" textAnchor="middle" fill="#AABAC1" fontSize="5.8" fontFamily="JetBrains Mono, monospace">NOT TO SCALE</text>
    </svg>
  </div>
}
