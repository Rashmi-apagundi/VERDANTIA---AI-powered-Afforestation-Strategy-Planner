import React from 'react'
import { useNavigate } from 'react-router-dom'
import { api, authDownload } from '../services/api.js'
import MapPicker from '../components/MapPicker.jsx'
import { Icons } from '../components/Icons.jsx'

const SPECIES = [
  'Azadirachta indica (Neem)',
  'Acacia nilotica (Babul)',
  'Prosopis cineraria (Khejri)',
  'Dalbergia sissoo (Shisham)',
  'Terminalia arjuna (Arjun)',
  'Tectona grandis (Teak)',
  'Syzygium cumini (Jamun)',
  'Mangifera indica (Mango)',
  'Ficus religiosa (Peepal)',
  'Casuarina equisetifolia (Casuarina)'
]

function KPI({icon,label,value}) {
  return (
    <div className='kpi'>
      <div className='icon'>{icon}</div>
      <div>
        <div className='label'>{label}</div>
        <div className='value'>{value}</div>
      </div>
    </div>
  )
}

export default function Dashboard(){
  const nav=useNavigate()
  const [user,setUser]=React.useState(()=>JSON.parse(sessionStorage.getItem('user')||'{}'))
  const [token]=React.useState(()=>sessionStorage.getItem('token'))
  const [err,setErr]=React.useState('')
  const [lat,setLat]=React.useState('12.9716')
  const [lon,setLon]=React.useState('77.5946')
  const [area,setArea]=React.useState(1000)
  const [reco,setReco]=React.useState(null)
  const [speciesChoice,setSpeciesChoice]=React.useState('Tectona grandis (Teak)')
  const [trees,setTrees]=React.useState(0)
  const [greenArea,setGreenArea]=React.useState('')
  const [project,setProject]=React.useState('My Green Site')
  const [reports,setReports]=React.useState([])
  const [uploads,setUploads]=React.useState([])
  const [leader,setLeader]=React.useState([])
  const [pendingComp,setPendingComp]=React.useState([])
  const [pendingUploads,setPendingUploads]=React.useState([])
  const [file,setFile]=React.useState(null)

  const roleIsUser = (user && user.role !== 'government')
  const displayRole = roleIsUser ? 'user' : 'government'

  React.useEffect(()=>{ if(!token){ nav('/login'); return } refreshAll() },[]) // eslint-disable-line react-hooks/exhaustive-deps

  async function refreshAll(){
    try{
      setErr('')
      const me = await api('/api/auth/me', {token})
      sessionStorage.setItem('user', JSON.stringify(me.user))
      setUser(me.user)
      if(me.user.role !== 'government'){
        const rep=await api('/api/compliance-reports',{token})
        setReports(rep.reports||[])
        const my=await api('/api/my-videos',{token})
        setUploads(my.videos||[])
      } else {
        const p=await api('/api/admin/compliance-pending',{token})
        setPendingComp(p.reports||[])
        const u=await api('/api/admin/uploads-pending',{token})
        setPendingUploads(u.uploads||[])
      }
      const lb=await api('/api/leaderboard')
      setLeader(lb.leaderboard||[])
    }catch(e){ setErr(e.message) }
  }

  async function getReco(){
    try{
      setErr('')
      const res=await api('/api/recommendation', { method:'POST', token, body:{ lat, lon, area_sqm: area } })
      setReco(res)
    }catch(e){ setErr(e.message) }
  }

  async function submitCompliance(){
    try{
      setErr('')
      const body={
        project_name:project,
        area_sqm:parseFloat(area),
        trees_planned:parseInt(trees||0),
        green_area_sqm: greenArea?parseFloat(greenArea):null,
        species_choice:speciesChoice, lat, lon
      }
      const res=await api('/api/compliance-check',{method:'POST', token, body})
      await refreshAll()
      alert(`Submitted. Required trees: ${res.result.required_trees}. Compliant: ${res.result.compliant?'Yes':'No'}`)
    }catch(e){ setErr(e.message) }
  }

  async function doUpload(){
    try{
      if(!file) return
      const fd=new FormData(); fd.append('file', file)
      await api('/api/upload-video',{method:'POST', token, formData:fd})
      setFile(null); await refreshAll()
    }catch(e){ setErr(e.message) }
  }

  async function approveReport(id){
    try{ await api(`/api/compliance-approve/${id}`,{method:'PUT', token}); await refreshAll() }
    catch(e){ setErr(e.message) }
  }

  async function approveUpload(id){
    try{ await api(`/api/upload-approve/${id}`,{method:'PUT', token}); await refreshAll() }
    catch(e){ setErr(e.message) }
  }

  function logout(){ sessionStorage.removeItem('token'); sessionStorage.removeItem('user'); nav('/login') }

  const reqTrees = Math.max(0, Math.ceil((parseFloat(area)||0)/80))
  const pct = Math.max(0, Math.min(100, Math.round(((parseInt(trees)||0) / (reqTrees||1))*100)))

  return (
    <div className='container'>
      <nav>
        <div className='brand' style={{display:'flex', alignItems:'center', gap:8}}>
          <Icons.Leaf width={28} height={28} style={{color:'var(--brand)'}}/>
          <h2 style={{margin:0}}>Verdantia</h2>
        </div>
        <div><span className='badge' style={{marginRight:10}}>{user.username} · {displayRole}</span><a onClick={logout}>Logout</a></div>
      </nav>

      <header className='hero'>
        <h1>Plan. Plant. Prove.</h1>
        <p>Pick a spot on the map, get site-specific species guidance, submit compliance, and earn points for verified planting.</p>
      </header>

      {err && <div className='card' style={{borderColor:'#fca5a5', background:'#fff1f2'}}><b>Error:</b> {err}</div>}

      {roleIsUser && <div className='kpis'>
        <KPI label='Your Points' value={user.points ?? '—'} icon={<Icons.Trophy width={24} height={24}/>}/>
        <KPI label='Reports Submitted' value={reports.length} icon={<Icons.File width={24} height={24}/>}/>
        <KPI label='Uploads' value={uploads.length} icon={<Icons.Plant width={24} height={24}/>}/>
        <KPI label='Required Trees (calc)' value={reqTrees} icon={<Icons.Leaf width={24} height={24}/>}/>
      </div>}

      {roleIsUser && (<>
        <div className='card section'>
          <h4><Icons.Leaf width={18} height={18}/> AI Recommendation</h4>
          <p className='subtle'>Baseline is constant; additional species adapt to climate at the selected location.</p>
          <div className='grid'>
            <div>
              <div className='grid'>
                <div><label>Latitude</label><br/><input value={lat} onChange={e=>setLat(e.target.value)}/></div>
                <div><label>Longitude</label><br/><input value={lon} onChange={e=>setLon(e.target.value)}/></div>
                <div><label>Area (sqm)</label><br/><input type='number' value={area} onChange={e=>setArea(e.target.value)}/></div>
              </div>
              <div className='map-shell'><MapPicker lat={lat} lon={lon} onChange={(a,b)=>{setLat(a); setLon(b)}}/></div>
              <div style={{marginTop:10, display:'flex', gap:8, alignItems:'center'}}>
                <button onClick={getReco}><Icons.Leaf width={16} height={16}/> Generate Recommendation</button>
                <div style={{flex:1}}>
                  <div className='subtle' style={{display:'flex', justifyContent:'space-between'}}><span>Compliance readiness</span><span>{pct}%</span></div>
                  <div className='progress'><span style={{width:`${pct}%`}}/></div>
                </div>
              </div>
            </div>
            <div>
              {!reco? <div className='card subtle'>No recommendation yet. Pick a location and click “Generate Recommendation”.</div> :
                <div className='card'>
                  <p><b>NDVI (site):</b> {reco.input.ndvi}</p>
                  <p><b>Always Recommended</b></p>
                  <ul>
                    {reco.recommendation.species.map((s,i)=><li key={i}>{s}</li>)}
                  </ul>
                  <p><b>Density/Hectare:</b> {reco.recommendation.density_per_hectare}</p>
                  <p><b>Pattern:</b> {reco.recommendation.pattern}</p>
                  <p><b>Climate Band:</b> {reco.preferred_by_climate.climate_band}</p>
                  <p><b>Preferred Species for this Climate</b></p>
                  <ul>{(reco.preferred_by_climate.species||[]).map((s,i)=><li key={i}>{s}</li>)}</ul>
                </div>
              }
            </div>
          </div>
        </div>

        <div className='card section'>
          <h4><Icons.File width={18} height={18}/> Compliance Check</h4>
          <p className='subtle'>Pick species and enter details. Approval generates a PDF with suitability & location guidance.</p>
          <div className='grid'>
            <div>
              <div className='grid'>
                <div><label>Project Name</label><br/><input value={project} onChange={e=>setProject(e.target.value)} /></div>
                <div><label>Area (sqm)</label><br/><input type='number' value={area} onChange={e=>setArea(e.target.value)} /></div>
                <div><label>Trees Planned</label><br/><input type='number' value={trees} onChange={e=>setTrees(e.target.value)} /></div>
                <div><label>Green Area (sqm, optional)</label><br/><input type='number' value={greenArea} onChange={e=>setGreenArea(e.target.value)} /></div>
                <div><label>Species</label><br/>
                  <select value={speciesChoice} onChange={e=>setSpeciesChoice(e.target.value)}>
                    {SPECIES.map(s=><option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
              </div>
              <div className='map-shell'><MapPicker lat={lat} lon={lon} onChange={(a,b)=>{setLat(a); setLon(b)}}/></div>
              <div style={{marginTop:10}}><button onClick={submitCompliance}><Icons.File width={16} height={16}/> Submit Compliance</button></div>
            </div>
            <div>
              <div className='card'>
                <div className='section-title'><h4>My Compliance Reports</h4></div>
                <table>
                  <thead><tr><th>Project</th><th>Status</th><th>Req Trees</th><th>Delta</th><th>Certificate</th></tr></thead>
                  <tbody>
                    {reports.map(r=>(
                      <tr key={r.id}>
                        <td>{r.project_name}</td>
                        <td>{r.status}</td>
                        <td>{r.result?.required_trees}</td>
                        <td>{r.result?.delta_trees}</td>
                        <td>
                          {r.status==='Approved'
                            ? <a onClick={()=>authDownload(`/api/compliance-certificate/${r.id}`)}>Download</a>
                            : <span className='subtle'>—</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>

        <div className='card section'>
          <h4><Icons.Plant width={18} height={18}/> Upload Planting Proof</h4>
          <p className='subtle'>Images/videos reviewed by government. Points added only after approval.</p>
          <div className='grid'>
            <div>
              <input type='file' onChange={e=>setFile(e.target.files?.[0])} />
              <div style={{marginTop:10}}><button onClick={doUpload}><Icons.Plant width={16} height={16}/> Upload</button></div>
            </div>
            <div>
              <table>
                <thead><tr><th>File</th><th>Status</th><th>Points</th><th>Link</th></tr></thead>
                <tbody>
                  {uploads.map(u=>(
                    <tr key={u.id}>
                      <td>{u.filename}</td>
                      <td>{u.status}</td>
                      <td>{u.points_awarded}</td>
                      <td>{u.url ? <a href={u.url} target='_blank' rel='noreferrer'>Open</a> : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className='card section'>
          <h4><Icons.Trophy width={18} height={18}/> Leaderboard</h4>
          <p className='subtle'>Only end-users are listed. Top user eligible for a cash prize (demo).</p>
          <table>
            <thead><tr><th>#</th><th>Username</th><th>Points</th></tr></thead>
            <tbody>
              {leader.map((u,i)=>(<tr key={u.username}><td>{i+1}</td><td>{u.username}</td><td>{u.points}</td></tr>))}
            </tbody>
          </table>

          {/* Redeem Voucher CTA under the leaderboard */}
          <div style={{ marginTop: 12, display:'flex', justifyContent:'flex-end' }}>
            <button
              className="primary"
              onClick={() => nav('/vouchers')}
              aria-label="Redeem Voucher"
            >
              🎁 Redeem Voucher
            </button>
          </div>
        </div>
      </>)}

      {!roleIsUser && (<>
        <div className='card section'>
          <h4><Icons.File width={18} height={18}/> Compliance Approvals</h4>
          <p className='subtle'>Card layout with applicant username. Approval issues a certificate with species suitability & planting location.</p>
          <div className='grid'>
            {pendingComp.map(r=>(
              <div className='gov-card' key={r.id}>
                <h4><Icons.File width={18} height={18}/> {r.project_name}</h4>
                <div className="meta"><Icons.User width={14} height={14}/> Applicant: <b>{r.username}</b></div>
                <div className="meta"><Icons.Plant width={14} height={14}/> Species: <b>{r.species_choice || '—'}</b></div>
                <div className="meta">Coords: <span className='pill'>{r.lat}, {r.lon}</span></div>
                <div style={{marginTop:10}}><button onClick={()=>approveReport(r.id)}><Icons.Shield width={14} height={14}/> Approve & Issue Certificate</button></div>
              </div>
            ))}
          </div>
        </div>

        <div className='card section'>
          <h4><Icons.Plant width={18} height={18}/> Proof Moderation</h4>
          <p className='subtle'>Approve valid uploads only. Approval credits +50 points automatically.</p>
          <table>
            <thead><tr><th>File</th><th>User</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>
              {pendingUploads.map(u=>(
                <tr key={u.id}>
                  <td>{u.filename}</td>
                  <td>{u.user_id}</td>
                  <td>{u.status}</td>
                  <td><button onClick={()=>approveUpload(u.id)}><Icons.Shield width={14} height={14}/> Approve & Award +50</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className='card section'>
          <h4><Icons.Trophy width={18} height={18}/> Leaderboard (Users Only)</h4>
          <p className='subtle'>Recognize top contributors. Top user gets a cash prize (demo policy).</p>
          <table>
            <thead><tr><th>#</th><th>User</th><th>Points</th></tr></thead>
            <tbody>
              {leader.map((u,i)=>(<tr key={u.username}><td>{i+1}</td><td>{u.username}</td><td>{u.points}</td></tr>))}
            </tbody>
          </table>
        </div>
      </>)}

      {/* Spacer so fixed CTA doesn't overlap the last section when scrolled to end */}
      <div style={{ height: 80 }} />

      {/* Sticky CTA: visible for end-users; opens the static page directly */}
      {roleIsUser && (
        <button
          onClick={() => (window.location.href = "/green-games.html")}
          aria-label="Let's Play and Learn"
          className="cta-play-learn"
        >
          🎮 Let’s Play and Learn 🌱
        </button>
      )}
    </div>
  )
}
