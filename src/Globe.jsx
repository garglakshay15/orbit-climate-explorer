import React,{useEffect,useRef,useState} from 'react'
import createGlobe from 'cobe'

export default function Globe({location,city}){
  const canvas=useRef(null)
  const [failed,setFailed]=useState(false)
  useEffect(()=>{
    if(failed)return
    const node=canvas.current
    const [lat,lon]=location
    const fail=()=>setFailed(true)
    node.addEventListener('webglcontextlost',fail)
    let globe
    try{
      if(!window.WebGLRenderingContext||!(node.getContext('webgl2')||node.getContext('webgl')))throw Error()
      globe=createGlobe(node,{
        width:240,height:240,devicePixelRatio:1.5,phi:1.5*Math.PI-lon*Math.PI/180,theta:lat*Math.PI/180,
        diffuse:1.3,dark:0,mapSamples:9000,mapBrightness:5,baseColor:[.73,.8,.77],
        glowColor:[0,0,0],markerColor:[.02,.33,.32],markers:[{location,size:.12}],
        onRender(state){state.width=node.width;state.height=node.height}
      })
    }catch{fail()}
    return ()=>{node.removeEventListener('webglcontextlost',fail);globe?.destroy()}
  },[location,failed])
  return <figure>{!failed&&<canvas ref={canvas} aria-hidden="true"/>}
    <figcaption>{city} · {location[0]}°, {location[1]}°</figcaption>
  </figure>
}