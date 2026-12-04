import { useEffect, useState } from "react";
import profilePlaceholder from "../../assets/profile-placeholder.svg";

export function PersonIcon({ size = 18 }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor"
         strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="8" r="4" />
      <path d="M4 20c0-4 4-6 8-6s8 2 8 6" />
    </svg>
  );
}

/** Foto profil bulat. Kalau tidak ada foto (atau gagal dimuat), tampil ikon orang. */
export function Avatar({ src, size = 32 }) {
  const [failed, setFailed] = useState(false);

  // Foto baru: coba tampilkan lagi.
  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (src && !failed) {
    return (
      <img
        className="avatar-img"
        src={src}
        alt=""
        width={size}
        height={size}
        onError={() => setFailed(true)}
      />
    );
  }
  return (
    <img
      className="avatar-img"
      src={profilePlaceholder}
      alt=""
      width={size}
      height={size}
    />
  );
}

export function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor"
         strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}

export function SegitigaBawah() {
  return (
    <svg width="17" height="14" viewBox="0 0 20 17" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M10 17L0 0L20 0L10 17Z" fill="#CECECE"/>
    </svg>
  );
}

export function PencilIcon() {
  return (
   <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
<mask id="stroke0_565_1005" maskUnits="userSpaceOnUse" x="3" y="5" width="16" height="16" fill="black">
<rect fill="white" x="3" y="5" width="16" height="16"/>
<path d="M13.5858 7.41421L6.39171 14.6083C6.19706 14.8029 6.09974 14.9003 6.03276 15.0186C5.96579 15.1368 5.93241 15.2704 5.86564 15.5374L5.20211 18.1915C5.11186 18.5526 5.06673 18.7331 5.16682 18.8332C5.2669 18.9333 5.44742 18.8881 5.80844 18.7979L5.80845 18.7979L8.46257 18.1344C8.72963 18.0676 8.86316 18.0342 8.98145 17.9672C9.09974 17.9003 9.19706 17.8029 9.39171 17.6083L16.5858 10.4142L16.5858 10.4142C17.2525 9.74755 17.5858 9.41421 17.5858 9C17.5858 8.58579 17.2525 8.25245 16.5858 7.58579L16.4142 7.41421C15.7475 6.74755 15.4142 6.41421 15 6.41421C14.5858 6.41421 14.2525 6.74755 13.5858 7.41421Z"/>
</mask>
<path d="M6.39171 14.6083L13.5858 7.41421C14.2525 6.74755 14.5858 6.41421 15 6.41421C15.4142 6.41421 15.7475 6.74755 16.4142 7.41421L16.5858 7.58579C17.2525 8.25245 17.5858 8.58579 17.5858 9C17.5858 9.41421 17.2525 9.74755 16.5858 10.4142L16.5858 10.4142L9.39171 17.6083C9.19706 17.8029 9.09974 17.9003 8.98145 17.9672C8.86316 18.0342 8.72963 18.0676 8.46257 18.1344L5.80845 18.7979L5.80844 18.7979C5.44742 18.8881 5.2669 18.9333 5.16682 18.8332C5.06673 18.7331 5.11186 18.5526 5.20211 18.1915L5.86564 15.5374C5.93241 15.2704 5.96579 15.1368 6.03276 15.0186C6.09974 14.9003 6.19706 14.8029 6.39171 14.6083Z" strokeWidth="2.4" stroke="#CECECE" mask="url(#stroke0_565_1005)"/>
<path d="M12.5 7.5L16.5 11.5" stroke="#CECECE"/>
</svg>

  );
}

export function PinIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
<path d="M14.7455 18.1315C14.7322 18.1223 14.7255 18.1177 14.7189 18.1131C11.2692 15.7225 8.27754 12.7308 5.88691 9.28108C5.88233 9.27448 5.87772 9.26782 5.86851 9.25451C5.86655 9.25169 5.86558 9.25028 5.86486 9.24924C5.45815 8.65858 5.78704 7.84444 6.4899 7.70202C6.49113 7.70177 6.49282 7.70144 6.49618 7.70076L7.45114 7.50977C8.44433 7.31113 8.94092 7.21182 9.4175 7.05236C9.77083 6.93415 10.1155 6.79139 10.4489 6.62514C10.8987 6.40089 11.32 6.11998 12.1628 5.55815L14.6358 3.90949C15.2888 3.47412 15.6153 3.25643 15.9711 3.29166C16.3269 3.32689 16.6044 3.60439 17.1594 4.15938L19.8406 6.84062C20.3956 7.39561 20.6731 7.67311 20.7083 8.02888C20.7436 8.38465 20.5259 8.71118 20.0905 9.36424L18.4419 11.8372C17.88 12.68 17.5991 13.1013 17.3749 13.5511C17.2086 13.8845 17.0659 14.2292 16.9476 14.5825C16.7882 15.0591 16.6889 15.5557 16.4902 16.5489L16.2992 17.5038C16.2986 17.5072 16.2982 17.5089 16.298 17.5101C16.1556 18.213 15.3414 18.5419 14.7508 18.1351C14.7497 18.1344 14.7483 18.1334 14.7455 18.1315Z" stroke="#CECECE"/>
<path d="M5 19L9.5 14.5" strokeLinecap="round" stroke="#CECECE"/>
</svg>

  );
}

export function TrashIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
<path d="M2.5 4.99984H4.16667M4.16667 4.99984H17.5M4.16667 4.99984V16.6665C4.16667 17.1085 4.34226 17.5325 4.65482 17.845C4.96738 18.1576 5.39131 18.3332 5.83333 18.3332H14.1667C14.6087 18.3332 15.0326 18.1576 15.3452 17.845C15.6577 17.5325 15.8333 17.1085 15.8333 16.6665V4.99984M6.66667 4.99984V3.33317C6.66667 2.89114 6.84226 2.46722 7.15482 2.15466C7.46738 1.8421 7.89131 1.6665 8.33333 1.6665H11.6667C12.1087 1.6665 12.5326 1.8421 12.8452 2.15466C13.1577 2.46722 13.3333 2.89114 13.3333 3.33317V4.99984M8.33333 9.1665V14.1665M11.6667 9.1665V14.1665" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" stroke="#B81B1B"/>
</svg>


  );
}

export function Titik3Icon() {
  return (
    <svg width="5" height="21" viewBox="0 0 5 21" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="2.5" cy="2.5" r="2.5" transform="matrix(1 0 0 -1 0 13)" fill="#CECECE"/>
      <circle cx="2.5" cy="2.5" r="2.5" transform="matrix(1 0 0 -1 0 21)" fill="#CECECE"/>
      <circle cx="2.5" cy="2.5" r="2.5" transform="matrix(1 0 0 -1 0 5)" fill="#CECECE"/>
    </svg>
  );
}

export function ArrowRightIcon() {
  return (
   <svg width="30" height="30" viewBox="0 0 30 30" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M2 15H19.5M11 9.5L20 15L11 21"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        stroke="#1A1C1D"
      />
    </svg>


  );
}

export function MenuIcon() {
  return (
    <svg width="30" height="30" viewBox="0 0 30 30" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="15" cy="15" r="15" fill="#CECECE"/>
      <rect x="4.5" y="8.7002" width="21" height="2.1" fill="#1A1C1D"/>
      <rect x="4.5" y="18.8999" width="21" height="2.1" fill="#1A1C1D"/>
      <rect x="4.5" y="13.7998" width="21" height="2.1" fill="#1A1C1D"/>
    </svg>


  );
}

export function SpinnerIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className="anti-mainstream-spinner" xmlns="http://www.w3.org/2000/svg">
      <path d="M8 5C9.10457 5 10 4.10457 10 3C10 1.89543 9.10457 1 8 1C6.89543 1 6 1.89543 6 3C6 4.10457 6.89543 5 8 5Z" fill="#CECECE"/>
      <path d="M3 9.5C3.82843 9.5 4.5 8.82843 4.5 8C4.5 7.17157 3.82843 6.5 3 6.5C2.17157 6.5 1.5 7.17157 1.5 8C1.5 8.82843 2.17157 9.5 3 9.5Z" fill="#CECECE"/>
      <path d="M11.5 4.75C11.6381 4.75 11.75 4.63807 11.75 4.5C11.75 4.36193 11.6381 4.25 11.5 4.25C11.3619 4.25 11.25 4.36193 11.25 4.5C11.25 4.63807 11.3619 4.75 11.5 4.75Z" fill="#CECECE"/>
      <path d="M5.62822 3.36172C5.00635 2.73359 3.99697 2.73359 3.3751 3.36172C2.75322 3.98984 2.75322 5.00859 3.3751 5.63672C3.99697 6.26484 5.00635 6.26484 5.62822 5.63672C6.2501 5.00859 6.2501 3.98984 5.62822 3.36172Z" fill="#CECECE"/>
      <path d="M13 8.5C13.2761 8.5 13.5 8.27614 13.5 8C13.5 7.72386 13.2761 7.5 13 7.5C12.7239 7.5 12.5 7.72386 12.5 8C12.5 8.27614 12.7239 8.5 13 8.5Z" fill="#CECECE"/>
      <path d="M11.5312 12.2812C11.9455 12.2812 12.2812 11.9455 12.2812 11.5312C12.2812 11.117 11.9455 10.7812 11.5312 10.7812C11.117 10.7812 10.7812 11.117 10.7812 11.5312C10.7812 11.9455 11.117 12.2812 11.5312 12.2812Z" fill="#CECECE"/>
      <path d="M8 14C8.55228 14 9 13.5523 9 13C9 12.4477 8.55228 12 8 12C7.44772 12 7 12.4477 7 13C7 13.5523 7.44772 14 8 14Z" fill="#CECECE"/>
      <path d="M4.5 12.75C5.19036 12.75 5.75 12.1904 5.75 11.5C5.75 10.8096 5.19036 10.25 4.5 10.25C3.80964 10.25 3.25 10.8096 3.25 11.5C3.25 12.1904 3.80964 12.75 4.5 12.75Z" fill="#CECECE"/>
    </svg>
  );
}

export function SkeletonWave() {
  return (
    <div className="skeleton-container">
      <div className="skeleton-bar wave-1"></div>
      <div className="skeleton-bar wave-2"></div>
      <div className="skeleton-bar wave-3"></div>
    </div>
  );
}

export function formatDate(value) {
  return new Date(value).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

/** Tampilan kolom Sumber: undefined = masih dimuat, null = gagal dimuat, angka = jumlah sumber. */
export function formatSourceCount(count) {
  if (count === undefined) return "…";
  if (count === null) return "—";
  if (count === 0) return "0 Sumber";
  if (count >= 100) return "99+ Sumber";
  return `${count} Sumber`;
}

export const SORT_OPTIONS = [
  { value: "newest", label: "Terbaru ",},
  { value: "title", label: "A-Z",},
];

export function truncateTitle(title, maxLength = 15) {
  if (!title) return "";
  if (title.length <= maxLength) return title;
  return title.slice(0, maxLength) + "...";
}

/**
 * Header untuk halaman setelah login.
 * - onBrandClick (opsional): kalau diisi, logo + nama aplikasi jadi tombol kembali.
 * - actions (opsional): elemen tambahan di sisi kanan, sebelum avatar.
 * - profile (opsional): { username, email, avatarUrl } untuk foto dan info akun di dropdown.
 * - onEditProfile: membuka halaman profil.
 */
