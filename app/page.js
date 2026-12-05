<div className="pic">{p.emoji}</div
<div className="pic" style={p.image_url ? { padding: 0 } : undefined}>{p.image_url ? <img src={p.image_url} alt={p.name} loading="lazy" style={{ width: '100%', height: 130, objectFit: 'cover', display: 'block' }} /> : p.emoji}</div>
