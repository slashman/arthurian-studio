import React from 'react'

/** Header and tool button styles shared by the Map Editor and the Map Chunks page. */
export const MAP_TOOLBAR_STYLES = {
    toolbar: { padding: '10px 20px', background: '#252526', borderBottom: '1px solid #333', display: 'flex', justifyContent: 'space-between', alignItems: 'center', zIndex: 10 } as React.CSSProperties,
    toolbarLeft: { display: 'flex', alignItems: 'center', gap: '20px' } as React.CSSProperties,
    title: { margin: 0, fontSize: '1.2rem' } as React.CSSProperties,
    subtitle: { fontSize: '0.8rem', color: '#888' } as React.CSSProperties,
    historyControls: { display: 'flex', background: '#333', borderRadius: '4px', padding: '2px' } as React.CSSProperties,
    historyButton: (disabled: boolean) => ({ background: 'none', border: 'none', color: !disabled ? '#fff' : '#666', padding: '6px 10px', cursor: !disabled ? 'pointer' : 'default', display: 'flex', alignItems: 'center' }) as React.CSSProperties,
    toolToggle: { display: 'flex', background: '#333', borderRadius: '4px', padding: '2px', marginLeft: '10px' } as React.CSSProperties,
    toolButton: (active: boolean) => ({ background: active ? '#007acc' : 'none', border: 'none', color: '#fff', padding: '6px 10px', cursor: 'pointer', display: 'flex', alignItems: 'center', borderRadius: '2px' }) as React.CSSProperties,
    zoomButton: (active: boolean) => ({ ...MAP_TOOLBAR_STYLES.toolButton(active), minWidth: '35px', justifyContent: 'center', fontSize: '0.85rem', fontWeight: 'bold' }) as React.CSSProperties
};
