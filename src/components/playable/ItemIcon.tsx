import React from 'react';

interface ItemIconProps {
  name: string;
  size?: number;
  className?: string;
}

/**
 * Hand-crafted painterly survival SVG icons matching the in-world Canvas drop art.
 */
export function ItemIcon({ name, size = 32, className = '' }: ItemIconProps) {
  const key = name.toLowerCase();
  const s = { width: size, height: size, viewBox: '0 0 36 36', fill: 'none', className };

  const renderArtwork = (): React.ReactNode => {
    if (key.includes('hacha')) {
      return (
        <>
          <path d="M9 28L23 11" stroke="#6c492a" strokeWidth="4.2" strokeLinecap="round" />
          <path d="M9 28L22 12" stroke="#9b6e42" strokeWidth="2" strokeLinecap="round" />
          <path d="M18 7C23 7 28 10 29 15L22 18L16 12L18 7Z" fill="#8f989e" stroke="#222629" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M23 9C26 10 27.5 12 28 14.5L24.5 15.5L21.5 11.5L23 9Z" fill="#c7d0d6" />
          <path d="M17.5 11.5L21 15.5" stroke="#d9b98b" strokeWidth="2.2" strokeLinecap="round" />
        </>
      );
    }
    if (key.includes('pico')) {
      return (
        <>
          <path d="M10 29L22 12" stroke="#6e4b2e" strokeWidth="4" strokeLinecap="round" />
          <path d="M9 12C15 8 23 8 29 15L26 18C22 13 16 12 11 15L9 12Z" fill="#e6dcc6" stroke="#2b2620" strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M12 11.5C17 9.5 22 10 26 14" stroke="#fff7e6" strokeWidth="1.3" strokeLinecap="round" />
          <path d="M18 11L21 15" stroke="#c9a574" strokeWidth="2.5" strokeLinecap="round" />
        </>
      );
    }
    if (key.includes('lanza')) {
      return (
        <>
          <path d="M7 29L25 11" stroke="#6e492a" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M22 8L30 6L28 14L23 13L22 8Z" fill="#9fb0ba" stroke="#1f2529" strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M24 9L29 7L27 12" fill="#d7e4ec" />
          <path d="M20 13L23 16" stroke="#c94b3b" strokeWidth="2.4" strokeLinecap="round" />
        </>
      );
    }
    if (key.includes('caña')) {
      return (
        <>
          <path d="M8 29Q14 14 27 8" stroke="#7d5632" strokeWidth="3" strokeLinecap="round" />
          <path d="M27 8V23" stroke="#d9d2c3" strokeWidth="1.3" strokeDasharray="2 1" />
          <path d="M27 23C27 25 25 26 24 24.5" stroke="#d7e2e8" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="14" cy="21" r="2.2" fill="#c9a574" stroke="#2c2218" strokeWidth="1" />
        </>
      );
    }
    if (key.includes('antorcha')) {
      return (
        <>
          <path d="M12 29L21 15" stroke="#6e4b2e" strokeWidth="4.4" strokeLinecap="round" />
          <path d="M18.5 14L23.5 17" stroke="#b39c7d" strokeWidth="4" strokeLinecap="round" />
          <path d="M21 6C26 9 27 14 22.5 16.5C18 14 17 10 21 6Z" fill="#e05b24" />
          <path d="M21.5 9C24 11 24.5 13.5 22 15C19.5 13.5 19.5 11.5 21.5 9Z" fill="#ffd166" />
        </>
      );
    }
    if (key.includes('escudo')) {
      return (
        <>
          <path d="M18 5L29 9V19C29 25 24 29 18 32C12 29 7 25 7 19V9L18 5Z" fill="#7c5332" stroke="#251a11" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M18 8L26 11V18.5C26 23 22.5 26 18 28.5C13.5 26 10 23 10 18.5V11L18 8Z" fill="#9c6c43" />
          <path d="M18 8V28.5" stroke="#4f331d" strokeWidth="1.8" />
          <circle cx="18" cy="18" r="3.6" fill="#d9a15b" stroke="#3c2614" strokeWidth="1.2" />
        </>
      );
    }
    if (key.includes('mochila')) {
      return (
        <>
          <rect x="9" y="10" width="18" height="20" rx="5" fill="#7c6340" stroke="#261f16" strokeWidth="1.6" />
          <path d="M10 12C10 9 13 7 18 7C23 7 26 9 26 12V16H10V12Z" fill="#9c7e52" stroke="#261f16" strokeWidth="1.4" />
          <rect x="13" y="20" width="10" height="7" rx="2" fill="#5e4a30" stroke="#2b2116" strokeWidth="1.2" />
          <rect x="16.5" y="15" width="3" height="4" rx="1" fill="#e5b869" />
        </>
      );
    }
    if (key.includes('fogata')) {
      return (
        <>
          <ellipse cx="18" cy="26" rx="12" ry="5" fill="#595e5c" stroke="#1f2221" strokeWidth="1.3" />
          <path d="M11 26L25 22M11 22L25 26" stroke="#5e3c20" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M18 6C24 12 26 19 22 24C19 26 16 26 14 24C10 19 12 12 18 6Z" fill="#d94e1f" />
          <path d="M18 11C21.5 15 22 19.5 19.5 22.5C17 24 15.5 23 14.5 21C14 18 15.5 14 18 11Z" fill="#ffc857" />
        </>
      );
    }
    if (key.includes('refugio')) {
      return (
        <>
          <path d="M5 27L18 9L31 27H5Z" fill="#3a332b" stroke="#1f1b16" strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M4 26L18 7L32 26L27 26L18 13L9 26H4Z" fill="#ccbba0" stroke="#2c241b" strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M18 7V26" stroke="#6c4b2e" strokeWidth="1.8" />
        </>
      );
    }
    if (key.includes('trampa')) {
      return (
        <>
          <rect x="7" y="13" width="22" height="14" rx="2" stroke="#9e7446" strokeWidth="2.4" fill="rgba(120,86,48,0.22)" />
          <path d="M8 14L28 26M28 14L8 26M14 13V27M22 13V27" stroke="#c9b48d" strokeWidth="1.4" />
          <circle cx="18" cy="20" r="3" fill="#d98a36" />
        </>
      );
    }
    if (key.includes('coco')) {
      return (
        <>
          <circle cx="18" cy="19" r="10.5" fill="#6b4426" stroke="#24160b" strokeWidth="1.6" />
          <path d="M12 13C15 10 21 10 23 13" stroke="#9c6b41" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="14.5" cy="21" r="1.6" fill="#2e1b0e" />
          <circle cx="19" cy="22.5" r="1.6" fill="#2e1b0e" />
          <circle cx="17.5" cy="18.2" r="1.4" fill="#2e1b0e" />
        </>
      );
    }
    if (key.includes('bayas rojas')) {
      return (
        <>
          <path d="M18 9C15 6 10 7 9 11C13 13 16 12 18 9Z" fill="#4f8f46" stroke="#1e381a" strokeWidth="1.2" />
          <path d="M18 9C21 6 26 7 27 11C23 13 20 12 18 9Z" fill="#3f7a38" stroke="#1e381a" strokeWidth="1.2" />
          <circle cx="13" cy="19" r="5" fill="#c93c2e" stroke="#3d120e" strokeWidth="1.3" />
          <circle cx="22.5" cy="19" r="5" fill="#b53326" stroke="#3d120e" strokeWidth="1.3" />
          <circle cx="18" cy="24" r="5.2" fill="#d94838" stroke="#3d120e" strokeWidth="1.3" />
          <circle cx="11.5" cy="17.2" r="1.4" fill="#ffb3a8" />
          <circle cx="16.5" cy="22.2" r="1.4" fill="#ffb3a8" />
        </>
      );
    }
    if (key.includes('bayas negras')) {
      return (
        <>
          <path d="M18 9C14 6 9 8 10 12C14 13 17 11 18 9Z" fill="#3b5e36" />
          <circle cx="13" cy="20" r="5" fill="#3c264a" stroke="#180e20" strokeWidth="1.4" />
          <circle cx="22.5" cy="20" r="5" fill="#2e1b3b" stroke="#180e20" strokeWidth="1.4" />
          <circle cx="18" cy="24" r="5.2" fill="#4f3361" stroke="#180e20" strokeWidth="1.4" />
          <circle cx="11.8" cy="18.2" r="1.3" fill="#b796cc" />
          <circle cx="16.6" cy="22.2" r="1.3" fill="#b796cc" />
        </>
      );
    }
    if (key.includes('pescado asado') || key.includes('asar pescado')) {
      return (
        <>
          <path d="M6 19C10 11 22 10 28 18C22 26 10 26 6 19Z" fill="#b86b35" stroke="#301a0b" strokeWidth="1.5" />
          <path d="M26 18L32 12V24L26 18Z" fill="#9c5628" stroke="#301a0b" strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M14 13L17 23M19 13L22 23" stroke="#5c2d10" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="11.5" cy="17.5" r="1.4" fill="#1e140c" />
        </>
      );
    }
    if (key.includes('pescado')) {
      return (
        <>
          <path d="M6 19C10 11 22 10 28 18C22 26 10 26 6 19Z" fill="#5b9ab5" stroke="#142b36" strokeWidth="1.5" />
          <path d="M26 18L32 12V24L26 18Z" fill="#467c94" stroke="#142b36" strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M11 14C15 12 21 12 25 16" stroke="#b3e1f2" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="11.5" cy="17.5" r="1.5" fill="#142b36" />
          <circle cx="11" cy="17" r="0.6" fill="#fff" />
        </>
      );
    }
    if (key.includes('carne ahumada') || key.includes('ahumar')) {
      return (
        <>
          <path d="M8 21C8 14 14 10 22 11C28 12 29 19 25 24C21 28 8 27 8 21Z" fill="#7d4429" stroke="#241108" strokeWidth="1.5" />
          <path d="M12 19C15 16 20 15 24 18" stroke="#c9885b" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="19" cy="19" r="3.4" fill="#e8dcc6" stroke="#47281a" strokeWidth="1.2" />
        </>
      );
    }
    if (key.includes('carne')) {
      return (
        <>
          <path d="M8 21C8 14 14 10 22 11C28 12 29 19 25 24C21 28 8 27 8 21Z" fill="#b84237" stroke="#36100c" strokeWidth="1.5" />
          <path d="M11 19C14 15 19 14 24 16" stroke="#e38d84" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="19" cy="19" r="3.6" fill="#f0e6d2" stroke="#5c211b" strokeWidth="1.2" />
        </>
      );
    }
    if (key.includes('cangrejo')) {
      return (
        <>
          <path d="M9 19L5 15M9 22L5 25M27 19L31 15M27 22L31 25" stroke="#8c2e20" strokeWidth="2.2" strokeLinecap="round" />
          <ellipse cx="18" cy="21" rx="9" ry="6.5" fill="#cf4e38" stroke="#3b120b" strokeWidth="1.4" />
          <circle cx="11" cy="12" r="3.4" fill="#e36d54" stroke="#3b120b" strokeWidth="1.2" />
          <circle cx="25" cy="12" r="3.4" fill="#e36d54" stroke="#3b120b" strokeWidth="1.2" />
        </>
      );
    }
    if (key.includes('almeja')) {
      return (
        <>
          <path d="M8 22C8 13 13 9 18 9C23 9 28 13 28 22L18 28L8 22Z" fill="#dfd4bf" stroke="#3b3428" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M18 27V11M18 27L12 13M18 27L24 13" stroke="#9e917a" strokeWidth="1.2" />
          <ellipse cx="18" cy="21" rx="4.5" ry="2.2" fill="#f7f0e1" />
        </>
      );
    }
    if (key.includes('sopa')) {
      return (
        <>
          <path d="M7 18H29C28 26 23 29 18 29C13 29 8 26 7 18Z" fill="#825634" stroke="#24160b" strokeWidth="1.5" />
          <ellipse cx="18" cy="18" rx="11" ry="3.8" fill="#c9854a" stroke="#472811" strokeWidth="1.2" />
          <path d="M14 13Q13 10 15 8M19 12Q18 9 20 7M23 13Q22 10 24 8" stroke="#e8e0d0" strokeWidth="1.5" strokeLinecap="round" opacity="0.8" />
        </>
      );
    }
    if (key.includes('seta')) {
      return (
        <>
          <path d="M15 20V28C15 29.5 21 29.5 21 28V20" fill="#e6dcc6" stroke="#362c22" strokeWidth="1.4" />
          <path d="M7 20C7 12 12 8 18 8C24 8 29 12 29 20H7Z" fill="#c95a3e" stroke="#36140c" strokeWidth="1.5" strokeLinejoin="round" />
          <circle cx="14" cy="14" r="1.8" fill="#f5ead4" />
          <circle cx="21" cy="12.5" r="1.6" fill="#f5ead4" />
          <circle cx="23" cy="17" r="1.3" fill="#f5ead4" />
        </>
      );
    }
    if (key.includes('agua')) {
      return (
        <>
          <path d="M18 6C18 6 9 16 9 22C9 27 13 30 18 30C23 30 27 27 27 22C27 16 18 6 18 6Z" fill="#4f9cc2" stroke="#132e3d" strokeWidth="1.5" />
          <path d="M14 21C14 18 16 15 17 13" stroke="#bce8fa" strokeWidth="2.2" strokeLinecap="round" />
        </>
      );
    }
    if (key.includes('antiséptico')) {
      return (
        <>
          <rect x="14" y="6" width="8" height="4" rx="1" fill="#a88154" stroke="#2e2112" strokeWidth="1.2" />
          <path d="M14 10H22L26 24C26 27.5 23 30 18 30C13 30 10 27.5 10 24L14 10Z" fill="#4fa67c" stroke="#132e20" strokeWidth="1.5" />
          <path d="M18 16V24M14 20H22" stroke="#e9fff2" strokeWidth="2.6" strokeLinecap="round" />
        </>
      );
    }
    if (key.includes('infusión')) {
      return (
        <>
          <path d="M10 17H26L24 27C23.5 28.5 21 29.5 18 29.5C15 29.5 12.5 28.5 12 27L10 17Z" fill="#6b9e70" stroke="#1d3320" strokeWidth="1.5" />
          <path d="M18 17C18 12 22 9 26 9C25 13 22 16 18 17Z" fill="#82cf8c" stroke="#1d3320" strokeWidth="1.2" />
          <path d="M13 12Q12 9 14 7M17 11Q16 8 18 6" stroke="#dff2e2" strokeWidth="1.4" strokeLinecap="round" opacity="0.8" />
        </>
      );
    }
    if (key.includes('vendaje')) {
      return (
        <>
          <rect x="7" y="13" width="22" height="11" rx="3" transform="rotate(-12 18 18)" fill="#e8e0cf" stroke="#363026" strokeWidth="1.4" />
          <path d="M18 14V23M13.5 18.5H22.5" stroke="#c9493b" strokeWidth="2.6" strokeLinecap="round" />
        </>
      );
    }
    if (key.includes('hierba')) {
      return (
        <>
          <path d="M18 29V12" stroke="#386e3e" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M18 22C12 22 9 18 9 14C13 14 17 17 18 22Z" fill="#59ad68" stroke="#1d3b22" strokeWidth="1.2" />
          <path d="M18 20C24 20 27 16 27 12C23 12 19 15 18 20Z" fill="#6cc47a" stroke="#1d3b22" strokeWidth="1.2" />
          <circle cx="18" cy="10" r="2.8" fill="#f5e396" />
        </>
      );
    }
    if (key.includes('tronco')) {
      return (
        <>
          <rect x="6" y="12" width="24" height="12" rx="4" fill="#6e4b2d" stroke="#24160a" strokeWidth="1.5" />
          <ellipse cx="26" cy="18" rx="4" ry="6" fill="#c79e6f" stroke="#24160a" strokeWidth="1.4" />
          <ellipse cx="26" cy="18" rx="2" ry="3.2" fill="none" stroke="#856038" strokeWidth="1.2" />
          <path d="M9 15H20" stroke="#946841" strokeWidth="1.6" strokeLinecap="round" />
        </>
      );
    }
    if (key.includes('madera seca')) {
      return (
        <>
          <path d="M7 24L27 11" stroke="#9c7e5b" strokeWidth="5" strokeLinecap="round" />
          <path d="M9 12L28 24" stroke="#b59770" strokeWidth="4.6" strokeLinecap="round" />
          <path d="M11 23L25 14" stroke="#d4bc98" strokeWidth="1.6" strokeLinecap="round" />
        </>
      );
    }
    if (key.includes('madera')) {
      return (
        <>
          <path d="M7 23L27 13" stroke="#6b4829" strokeWidth="6" strokeLinecap="round" />
          <path d="M8 21L26 12" stroke="#996b42" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M17 16L22 9" stroke="#6b4829" strokeWidth="3.2" strokeLinecap="round" />
        </>
      );
    }
    if (key.includes('carbón')) {
      return (
        <>
          <path d="M8 22L12 11L23 9L28 19L23 27L12 26L8 22Z" fill="#2c3030" stroke="#121414" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M12 11L20 14L23 9" stroke="#5a6161" strokeWidth="1.4" />
          <path d="M17 21L22 23" stroke="#e86f38" strokeWidth="1.6" strokeLinecap="round" opacity="0.85" />
        </>
      );
    }
    if (key.includes('pedernal')) {
      return (
        <>
          <path d="M9 24L13 10L24 8L27 19L19 28L9 24Z" fill="#465866" stroke="#192129" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M13 10L24 8L19 17L13 10Z" fill="#89b0c7" />
          <path d="M18 17L27 19L19 28L18 17Z" fill="#2e3b45" />
        </>
      );
    }
    if (key.includes('piedra afilada')) {
      return (
        <>
          <path d="M18 6L27 22L18 30L9 22L18 6Z" fill="#8a9194" stroke="#222629" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M18 6L27 22L18 20V6Z" fill="#bcc4c7" />
        </>
      );
    }
    if (key.includes('piedra')) {
      return (
        <>
          <path d="M7 22L10 13L19 9L28 15L26 25L15 27L7 22Z" fill="#737875" stroke="#242625" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M10 13L19 9L21 16L12 18L10 13Z" fill="#a8ada8" />
        </>
      );
    }
    if (key.includes('cuerda')) {
      return (
        <>
          <ellipse cx="18" cy="18" rx="10" ry="8" stroke="#b89861" strokeWidth="4.4" fill="none" />
          <ellipse cx="18" cy="18" rx="5.5" ry="4" stroke="#8c6f3e" strokeWidth="3.2" fill="none" />
          <path d="M26 21L30 28" stroke="#b89861" strokeWidth="3.4" strokeLinecap="round" />
        </>
      );
    }
    if (key.includes('fibra')) {
      return (
        <>
          <path d="M9 26Q14 14 23 8M12 28Q18 16 26 11M15 29Q22 18 28 15" stroke="#8aa862" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M14 20L21 22" stroke="#d4bd88" strokeWidth="2.6" strokeLinecap="round" />
        </>
      );
    }
    if (key.includes('resina')) {
      return (
        <>
          <path d="M18 7C24 14 27 19 25 24C23 28 13 28 11 24C9 19 12 14 18 7Z" fill="#d98924" stroke="#452707" strokeWidth="1.5" />
          <ellipse cx="15.5" cy="19" rx="2.4" ry="4.5" transform="rotate(-15 15.5 19)" fill="#ffd880" opacity="0.78" />
        </>
      );
    }
    if (key.includes('hueso')) {
      return (
        <>
          <path d="M11 25L25 11" stroke="#ede5d2" strokeWidth="5.2" strokeLinecap="round" />
          <circle cx="9.5" cy="23.5" r="3" fill="#ede5d2" stroke="#4a4236" strokeWidth="1.1" />
          <circle cx="12.5" cy="26.5" r="3" fill="#ede5d2" stroke="#4a4236" strokeWidth="1.1" />
          <circle cx="23.5" cy="9.5" r="3" fill="#ede5d2" stroke="#4a4236" strokeWidth="1.1" />
          <circle cx="26.5" cy="12.5" r="3" fill="#ede5d2" stroke="#4a4236" strokeWidth="1.1" />
        </>
      );
    }
    if (key.includes('piel')) {
      return (
        <>
          <path d="M8 10C13 12 23 12 28 10L26 26C22 25 14 25 10 26L8 10Z" fill="#9c6a3e" stroke="#2e1d0f" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M11 14H25" stroke="#c49160" strokeWidth="2" strokeLinecap="round" />
        </>
      );
    }
    if (key.includes('tela')) {
      return (
        <>
          <path d="M8 12L28 9L25 26L7 24L8 12Z" fill="#d9cbb0" stroke="#3d3529" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M11 16L24 14M10 20L22 19" stroke="#a69474" strokeWidth="1.4" strokeDasharray="3 2" />
        </>
      );
    }
    if (key.includes('bobina')) {
      return (
        <>
          <rect x="9" y="11" width="18" height="14" rx="3" fill="#c9743c" stroke="#381d0b" strokeWidth="1.5" />
          <path d="M9 15H27M9 18H27M9 21H27" stroke="#f0a86e" strokeWidth="1.8" />
          <path d="M9 11V25M27 11V25" stroke="#636c70" strokeWidth="3" />
        </>
      );
    }
    if (key.includes('batería')) {
      return (
        <>
          <rect x="8" y="12" width="20" height="16" rx="2.5" fill="#3a4c54" stroke="#141c20" strokeWidth="1.5" />
          <rect x="11" y="9" width="4" height="3.5" fill="#c9493b" />
          <rect x="21" y="9" width="4" height="3.5" fill="#8d99a0" />
          <path d="M19 15L15 21H19L17 26L22 19H18L19 15Z" fill="#f5c65b" />
        </>
      );
    }
    if (key.includes('radio')) {
      return (
        <>
          <path d="M24 13L28 5" stroke="#99a8ad" strokeWidth="2.2" strokeLinecap="round" />
          <rect x="7" y="13" width="22" height="16" rx="2.5" fill="#4f5b5e" stroke="#181f21" strokeWidth="1.5" />
          <rect x="10" y="16" width="11" height="6" rx="1" fill="#1e2b27" />
          <circle cx="24.5" cy="19" r="2.2" fill="#d98a36" />
          <path d="M10 25H26" stroke="#7d8a8e" strokeWidth="1.5" strokeDasharray="2 2" />
        </>
      );
    }
    // Default survival bundle icon
    return (
      <>
        <circle cx="18" cy="18" r="10" fill="#c9a574" stroke="#2e2418" strokeWidth="1.5" />
        <circle cx="15" cy="15" r="2.5" fill="#f5e6cc" opacity="0.6" />
      </>
    );
  };

  return <svg {...s}>{renderArtwork()}</svg>;
}
