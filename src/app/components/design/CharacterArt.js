'use client';

// Artwork adapted from rochmatt/nodekpt-test-desain at 90b5328f.
export default function CharacterArt({ character = 'raka' }) {
  const Art = { raka: MaleHoodieEngineerSvg, nadia: FemaleBlazerArchitectSvg, bima: MaleBomberSpecialistSvg, sinta: FemaleCyberEngineerSvg }[character] || MaleHoodieEngineerSvg;
  return <Art />;
}

const MaleHoodieEngineerSvg = () => (
  <svg viewBox="0 0 420 420" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
    <defs>
      <linearGradient id="rakaSkin" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#FFE0C8" />
        <stop offset="60%" stopColor="#F7BFA0" />
        <stop offset="100%" stopColor="#E09875" />
      </linearGradient>
      <linearGradient id="rakaHoodie" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#00E5FF" />
        <stop offset="45%" stopColor="#0088FF" />
        <stop offset="100%" stopColor="#0A2E6E" />
      </linearGradient>
      <linearGradient id="rakaSleeves" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#FFFFFF" />
        <stop offset="100%" stopColor="#CBD5E1" />
      </linearGradient>
      <linearGradient id="rakaPants" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#1E293B" />
        <stop offset="100%" stopColor="#0F172A" />
      </linearGradient>
      <linearGradient id="rakaShoe" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#FF7A00" />
        <stop offset="50%" stopColor="#FF5500" />
        <stop offset="100%" stopColor="#C2410C" />
      </linearGradient>
      <linearGradient id="rakaLaptop" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#F8FAFC" />
        <stop offset="100%" stopColor="#94A3B8" />
      </linearGradient>
      <linearGradient id="rakaVisor" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.85" />
        <stop offset="50%" stopColor="#E0F2FE" stopOpacity="0.65" />
        <stop offset="100%" stopColor="#0284C7" stopOpacity="0.85" />
      </linearGradient>
    </defs>

    {/* Floating Tech Data Cubes around Raka */}
    <g opacity="0.9">
      <rect x="62" y="105" width="26" height="26" rx="6" transform="rotate(-15 62 105)" fill="#00E5FF" fillOpacity="0.25" stroke="#00E5FF" strokeWidth="2" />
      <circle cx="348" cy="128" r="14" fill="#FF6B00" fillOpacity="0.3" stroke="#FF9E00" strokeWidth="2" />
      <rect x="330" y="255" width="22" height="22" rx="5" transform="rotate(20 330 255)" fill="#38BDF8" fillOpacity="0.25" stroke="#7DD3FC" strokeWidth="1.5" />
    </g>

    {/* Back Floating Leg (Right Leg bent) */}
    <path
      d="M215 258 C235 280, 265 305, 250 345 L222 352 C228 318, 205 292, 190 272 Z"
      fill="url(#rakaPants)"
    />
    {/* Right Sneaker */}
    <g transform="translate(212, 340) rotate(14)">
      <rect x="0" y="0" width="52" height="26" rx="12" fill="#FFFFFF" />
      <path d="M4 14 H48 V22 C48 25 45 26 42 26 H8 C4 26 2 24 2 20 Z" fill="url(#rakaShoe)" />
      <rect x="14" y="4" width="16" height="6" rx="3" fill="#0088FF" />
    </g>

    {/* Front Floating Leg (Left Leg lifted dynamically) */}
    <path
      d="M175 248 C145 262, 118 285, 108 326 L138 336 C148 302, 172 285, 202 270 Z"
      fill="#1E293B"
    />
    {/* Knee Tech Strap */}
    <rect x="128" y="276" width="32" height="9" rx="4" transform="rotate(22 128 276)" fill="#FF6B00" />
    {/* Left Sneaker */}
    <g transform="translate(76, 316) rotate(-18)">
      <rect x="0" y="0" width="58" height="28" rx="13" fill="#FFFFFF" />
      <path d="M2 16 H56 V24 C56 27 52 28 48 28 H8 C3 28 0 25 0 21 Z" fill="url(#rakaShoe)" />
      <circle cx="28" cy="11" r="4" fill="#00E5FF" />
    </g>

    {/* Waving Left Arm (Raised High like Screenshot 1 but masculine hoodie sleeve) */}
    <path
      d="M185 162 C152 135, 125 102, 102 72 L82 88 C105 122, 134 156, 168 182 Z"
      fill="url(#rakaSleeves)"
    />
    {/* Orange Cuff on Left Arm */}
    <rect x="82" y="70" width="26" height="10" rx="4" transform="rotate(-38 82 70)" fill="#FF6B00" />
    {/* Waving Hand */}
    <g transform="translate(62, 46) rotate(-25)">
      <rect x="8" y="14" width="22" height="22" rx="8" fill="url(#rakaSkin)" />
      <rect x="4" y="4" width="6" height="16" rx="3" fill="url(#rakaSkin)" />
      <rect x="12" y="1" width="6" height="18" rx="3" fill="url(#rakaSkin)" />
      <rect x="20" y="3" width="6" height="16" rx="3" fill="url(#rakaSkin)" />
      <rect x="27" y="8" width="5" height="14" rx="2.5" fill="url(#rakaSkin)" />
      <rect x="0" y="16" width="12" height="6" rx="3" transform="rotate(-30 0 16)" fill="url(#rakaSkin)" />
      {/* Fingerless Tech Glove */}
      <rect x="7" y="17" width="23" height="14" rx="5" fill="#0F172A" />
      <circle cx="18" cy="24" r="3" fill="#00E5FF" />
    </g>

    {/* Torso — Modern Techwear Hoodie */}
    <path
      d="M162 155 C162 142, 248 142, 254 160 L264 252 C264 265, 248 274, 210 274 C172 274, 154 264, 156 248 Z"
      fill="url(#rakaHoodie)"
    />
    {/* Hoodie Center Zipper & Chest Tech Stripe */}
    <line x1="208" y1="152" x2="204" y2="272" stroke="#E0F2FE" strokeWidth="3" strokeOpacity="0.6" />
    <path d="M166 190 H252" stroke="#FF6B00" strokeWidth="5" strokeLinecap="round" />
    {/* Hoodie Drawstrings */}
    <path d="M196 156 C194 172, 190 182, 192 195" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
    <path d="M218 156 C220 172, 224 182, 222 195" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />

    {/* Neck */}
    <rect x="195" y="126" width="26" height="30" rx="10" fill="url(#rakaSkin)" />

    {/* Head (Cheerful Young Male) */}
    <g transform="translate(166, 62)">
      {/* Back Hair */}
      <path
        d="M14 38 C8 14, 32 0, 56 4 C80 6, 94 24, 88 50 Z"
        fill="#0F172A"
      />
      {/* Head Base */}
      <rect x="16" y="18" width="64" height="70" rx="30" fill="url(#rakaSkin)" />
      {/* Ears */}
      <circle cx="15" cy="54" r="9" fill="url(#rakaSkin)" />
      <circle cx="81" cy="54" r="9" fill="url(#rakaSkin)" />

      {/* Over-Ear Cyber Headphones */}
      <path d="M12 48 C10 14, 86 14, 84 48" stroke="#38BDF8" strokeWidth="7" strokeLinecap="round" fill="none" />
      <rect x="4" y="40" width="14" height="26" rx="7" fill="#FF6B00" stroke="#FFFFFF" strokeWidth="2" />
      <rect x="78" y="40" width="14" height="26" rx="7" fill="#FF6B00" stroke="#FFFFFF" strokeWidth="2" />

      {/* Modern Styled Spiky/Textured Male Hair */}
      <path
        d="M14 36 C18 14, 38 6, 60 10 C75 12, 86 24, 84 38 C74 28, 62 26, 48 30 C36 33, 24 30, 14 36 Z"
        fill="#1E293B"
      />
      <path d="M28 12 L22 2 L38 10 Z" fill="#1E293B" />
      <path d="M45 9 L44 -2 L56 9 Z" fill="#1E293B" />

      {/* Futuristic AR Visor Glasses */}
      <rect
        x="20"
        y="36"
        width="56"
        height="22"
        rx="8"
        fill="url(#rakaVisor)"
        stroke="#FFFFFF"
        strokeWidth="2.5"
      />
      {/* Eyes behind Visor */}
      <circle cx="36" cy="47" r="3.5" fill="#0F172A" />
      <circle cx="60" cy="47" r="3.5" fill="#0F172A" />
      <circle cx="37.5" cy="45.5" r="1.2" fill="#FFFFFF" />
      <circle cx="61.5" cy="45.5" r="1.2" fill="#FFFFFF" />
      {/* Visor HUD Glint */}
      <line x1="26" y1="41" x2="36" y2="41" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />

      {/* Big Confident Smile */}
      <path
        d="M36 66 Q48 78 60 66 Z"
        fill="#E11D48"
      />
      <path
        d="M38 66 H58 Q48 71 38 66 Z"
        fill="#FFFFFF"
      />
    </g>

    {/* Right Arm holding Silver Ultrabook Laptop */}
    <path
      d="M248 166 C276 184, 294 214, 272 238 L228 232 L238 208 L256 210 C262 198, 250 184, 238 176 Z"
      fill="url(#rakaSleeves)"
    />

    {/* Glowing Ultrabook Laptop in Lap/Hand */}
    <g transform="translate(185, 192) rotate(-8)">
      {/* Laptop Base */}
      <rect x="0" y="48" width="92" height="10" rx="5" fill="#64748B" />
      {/* Laptop Screen Back */}
      <rect x="10" y="0" width="84" height="52" rx="8" fill="url(#rakaLaptop)" stroke="#E2E8F0" strokeWidth="2" />
      {/* Glowing NodeKPT Logo on Laptop Lid */}
      <circle cx="52" cy="26" r="11" fill="#0064D2" />
      <text x="47" y="30" fill="#FFFFFF" fontSize="12" fontWeight="bold" fontFamily="sans-serif">
        N
      </text>
      {/* Hologram Telemetry Floating Above Laptop */}
      <rect
        x="16"
        y="-28"
        width="72"
        height="22"
        rx="6"
        fill="#00E5FF"
        fillOpacity="0.25"
        stroke="#00E5FF"
        strokeWidth="1.5"
      />
      <polyline
        points="22,-14 34,-21 46,-15 58,-23 70,-17 80,-22"
        fill="none"
        stroke="#38BDF8"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </g>

    {/* Right Hand resting on Laptop */}
    <circle cx="222" cy="228" r="10" fill="url(#rakaSkin)" />
  </svg>
);

/* ============================================================================
 * 2. NADIA KIRANA — Perempuan dengan Smart Blazer Cream/Emerald, Tablet & AR Glasses
 * ============================================================================ */
const FemaleBlazerArchitectSvg = () => (
  <svg viewBox="0 0 420 420" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
    <defs>
      <linearGradient id="nadiaSkin" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#FFE6D5" />
        <stop offset="65%" stopColor="#F9C7AE" />
        <stop offset="100%" stopColor="#E6A282" />
      </linearGradient>
      <linearGradient id="nadiaBlazer" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#FFFBEB" />
        <stop offset="100%" stopColor="#FDE68A" />
      </linearGradient>
      <linearGradient id="nadiaShirt" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#10B981" />
        <stop offset="100%" stopColor="#047857" />
      </linearGradient>
      <linearGradient id="nadiaSkirt" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#1E3A8A" />
        <stop offset="100%" stopColor="#0F172A" />
      </linearGradient>
      <linearGradient id="nadiaHair" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#3B1D14" />
        <stop offset="100%" stopColor="#1C0D08" />
      </linearGradient>
    </defs>

    {/* Floating Cloud & Star Sparkles */}
    <circle cx="78" cy="115" r="10" fill="#10B981" fillOpacity="0.4" stroke="#6EE7B7" strokeWidth="2" />
    <circle cx="342" cy="105" r="14" fill="#F59E0B" fillOpacity="0.35" stroke="#FDE68A" strokeWidth="2" />

    {/* Long Flowing Hair Back */}
    <path
      d="M175 95 C155 135, 145 185, 165 215 C195 225, 255 225, 275 198 C288 165, 270 120, 245 95 Z"
      fill="url(#nadiaHair)"
    />

    {/* Legs in Floating Graceful Pose */}
    <path
      d="M168 258 C142 285, 128 318, 118 354 L144 362 C156 328, 175 298, 198 272 Z"
      fill="url(#nadiaSkin)"
    />
    <path
      d="M210 264 C205 298, 192 330, 178 365 L204 372 C222 338, 236 302, 242 268 Z"
      fill="url(#nadiaSkin)"
    />

    {/* Stylish White & Emerald Sneakers */}
    <g transform="translate(88, 344) rotate(-16)">
      <rect x="0" y="0" width="52" height="24" rx="11" fill="#FFFFFF" />
      <rect x="2" y="15" width="48" height="9" rx="4" fill="#10B981" />
      <circle cx="26" cy="9" r="4" fill="#F59E0B" />
    </g>
    <g transform="translate(154, 358) rotate(-8)">
      <rect x="0" y="0" width="52" height="24" rx="11" fill="#FFFFFF" />
      <rect x="2" y="15" width="48" height="9" rx="4" fill="#10B981" />
      <circle cx="26" cy="9" r="4" fill="#F59E0B" />
    </g>

    {/* Pleated Navy Skirt */}
    <path
      d="M158 232 L256 232 L272 288 C235 302, 175 298, 142 282 Z"
      fill="url(#nadiaSkirt)"
    />
    {/* Skirt Pleat Lines */}
    <line x1="185" y1="236" x2="174" y2="288" stroke="#3B82F6" strokeWidth="1.5" strokeOpacity="0.4" />
    <line x1="212" y1="236" x2="210" y2="292" stroke="#3B82F6" strokeWidth="1.5" strokeOpacity="0.4" />
    <line x1="238" y1="236" x2="246" y2="288" stroke="#3B82F6" strokeWidth="1.5" strokeOpacity="0.4" />

    {/* Left Arm Raised Waving */}
    <path
      d="M174 156 C142 132, 118 100, 98 68 L78 82 C100 118, 128 152, 162 178 Z"
      fill="url(#nadiaBlazer)"
    />
    {/* Emerald Cuff */}
    <rect x="78" y="66" width="24" height="9" rx="4" transform="rotate(-35 78 66)" fill="#10B981" />
    {/* Left Hand */}
    <circle cx="76" cy="58" r="12" fill="url(#nadiaSkin)" />
    <path d="M68 50 L62 34 M75 47 L73 30 M82 49 L84 34" stroke="url(#nadiaSkin)" strokeWidth="5.5" strokeLinecap="round" />

    {/* Torso — Smart Casual Cream Varsity Blazer over Emerald Top */}
    <path
      d="M164 148 C168 138, 246 138, 250 148 L258 238 L156 238 Z"
      fill="url(#nadiaBlazer)"
    />
    {/* Inner Emerald Shirt V-zone */}
    <polygon points="192,144 222,144 216,238 198,238" fill="url(#nadiaShirt)" />
    {/* Blazer Lapels */}
    <path d="M188 144 L174 188 L196 202 Z" fill="#F59E0B" fillOpacity="0.35" />
    <path d="M226 144 L240 188 L218 202 Z" fill="#F59E0B" fillOpacity="0.35" />

    {/* Neck */}
    <rect x="196" y="120" width="22" height="28" rx="9" fill="url(#nadiaSkin)" />

    {/* Head (Confident Young Woman) */}
    <g transform="translate(168, 56)">
      <rect x="14" y="18" width="60" height="66" rx="29" fill="url(#nadiaSkin)" />
      {/* Blush Cheeks */}
      <circle cx="26" cy="56" r="6" fill="#FB7185" fillOpacity="0.35" />
      <circle cx="62" cy="56" r="6" fill="#FB7185" fillOpacity="0.35" />

      {/* Stylish Bangs & Hair */}
      <path
        d="M12 42 C10 14, 34 4, 52 6 C72 8, 80 24, 78 44 C70 28, 58 24, 44 26 C30 28, 20 32, 12 42 Z"
        fill="url(#nadiaHair)"
      />
      {/* Cute Emerald Hair Clip */}
      <rect x="62" y="22" width="14" height="6" rx="3" transform="rotate(15 62 22)" fill="#10B981" />

      {/* Transparent Smart Glasses */}
      <rect x="18" y="36" width="24" height="17" rx="6" fill="#E0F2FE" fillOpacity="0.45" stroke="#10B981" strokeWidth="2.2" />
      <rect x="46" y="36" width="24" height="17" rx="6" fill="#E0F2FE" fillOpacity="0.45" stroke="#10B981" strokeWidth="2.2" />
      <line x1="42" y1="43" x2="46" y2="43" stroke="#10B981" strokeWidth="2.2" />

      {/* Eyes */}
      <circle cx="30" cy="44" r="3.2" fill="#1E293B" />
      <circle cx="58" cy="44" r="3.2" fill="#1E293B" />
      <circle cx="31" cy="43" r="1.1" fill="#FFFFFF" />
      <circle cx="59" cy="43" r="1.1" fill="#FFFFFF" />

      {/* Joyful Smile */}
      <path d="M36 62 Q44 72 52 62 Z" fill="#F43F5E" />
    </g>

    {/* Tablet Cloud Display held in Right Hand */}
    <g transform="translate(215, 174) rotate(8)">
      <rect x="0" y="0" width="56" height="72" rx="10" fill="#0F172A" stroke="#10B981" strokeWidth="2.5" />
      <circle cx="28" cy="26" r="10" fill="#10B981" fillOpacity="0.25" stroke="#34D399" strokeWidth="1.5" />
      <line x1="12" y1="48" x2="44" y2="48" stroke="#6EE7B7" strokeWidth="3" strokeLinecap="round" />
      <line x1="12" y1="57" x2="34" y2="57" stroke="#A7F3D0" strokeWidth="2.5" strokeLinecap="round" />
    </g>

    {/* Right Arm & Hand holding Tablet */}
    <path
      d="M248 158 C275 175, 290 202, 268 224 L242 216"
      stroke="url(#nadiaBlazer)"
      strokeWidth="22"
      strokeLinecap="round"
      fill="none"
    />
    <circle cx="242" cy="214" r="10" fill="url(#nadiaSkin)" />
  </svg>
);

/* ============================================================================
 * 3. BIMA SANTOSO — Laki-Laki dengan Bomber Jacket Coral-Orange & Dual Terminal
 * ============================================================================ */
const MaleBomberSpecialistSvg = () => (
  <svg viewBox="0 0 420 420" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
    <defs>
      <linearGradient id="bimaSkin" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#FAD6B8" />
        <stop offset="100%" stopColor="#D99B72" />
      </linearGradient>
      <linearGradient id="bimaBomber" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#FF7A00" />
        <stop offset="100%" stopColor="#EA580C" />
      </linearGradient>
      <linearGradient id="bimaJeans" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#334155" />
        <stop offset="100%" stopColor="#0F172A" />
      </linearGradient>
    </defs>

    {/* Cross-legged Floating Pose */}
    <path
      d="M142 272 C115 292, 130 330, 185 332 L245 332 C295 330, 305 292, 275 272 Z"
      fill="url(#bimaJeans)"
    />
    {/* Left & Right Sporty High-Tops */}
    <rect x="108" y="310" width="48" height="24" rx="10" transform="rotate(-12 108 310)" fill="#FFFFFF" stroke="#FF7A00" strokeWidth="3" />
    <rect x="262" y="302" width="48" height="24" rx="10" transform="rotate(14 262 302)" fill="#FFFFFF" stroke="#FF7A00" strokeWidth="3" />

    {/* Bomber Jacket Torso */}
    <path
      d="M156 154 C162 140, 258 140, 264 154 L274 268 C240 282, 180 282, 146 268 Z"
      fill="url(#bimaBomber)"
    />
    {/* Inner White Tee */}
    <polygon points="190,148 230,148 224,268 196,268" fill="#F8FAFC" />
    {/* Varsity Striped Collar & Waistband */}
    <rect x="154" y="258" width="112" height="12" rx="6" fill="#0F172A" />

    {/* Arms raised holding Holographic Server Cube & Gamepad/Terminal */}
    <path d="M160 166 C125 182, 118 215, 148 232" stroke="url(#bimaBomber)" strokeWidth="24" strokeLinecap="round" />
    <path d="M260 166 C295 182, 302 215, 272 232" stroke="url(#bimaBomber)" strokeWidth="24" strokeLinecap="round" />

    {/* Head */}
    <g transform="translate(170, 58)">
      <rect x="12" y="18" width="60" height="66" rx="28" fill="url(#bimaSkin)" />
      {/* Cool Undercut Hair */}
      <path d="M10 36 C12 10, 42 2, 68 12 C78 18, 76 34, 74 40 C60 26, 28 24, 10 36 Z" fill="#0F172A" />
      {/* Yellow/Amber Gaming Visor */}
      <rect x="16" y="36" width="52" height="18" rx="7" fill="#FACC15" fillOpacity="0.8" stroke="#FFFFFF" strokeWidth="2" />
      <circle cx="30" cy="45" r="3" fill="#0F172A" />
      <circle cx="54" cy="45" r="3" fill="#0F172A" />
      {/* Smile */}
      <path d="M32 63 Q42 73 52 63" stroke="#0F172A" strokeWidth="3.5" strokeLinecap="round" fill="none" />
    </g>

    {/* Floating Wide Terminal Screen in Front */}
    <g transform="translate(142, 206)">
      <rect x="0" y="0" width="136" height="54" rx="12" fill="#0F172A" stroke="#38BDF8" strokeWidth="2.5" />
      <rect x="12" y="12" width="48" height="8" rx="4" fill="#FF7A00" />
      <rect x="12" y="26" width="82" height="6" rx="3" fill="#38BDF8" fillOpacity="0.7" />
      <rect x="12" y="36" width="64" height="6" rx="3" fill="#10B981" fillOpacity="0.7" />
      <circle cx="114" cy="27" r="11" fill="#10B981" fillOpacity="0.25" stroke="#10B981" strokeWidth="2" />
    </g>
  </svg>
);

/* ============================================================================
 * 4. SINTA MAHARANI — Perempuan dengan Tech Jacket Violet/Blue & Hologram Node
 * ============================================================================ */
const FemaleCyberEngineerSvg = () => (
  <svg viewBox="0 0 420 420" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
    <defs>
      <linearGradient id="sintaSkin" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#FFE4D6" />
        <stop offset="100%" stopColor="#E8A588" />
      </linearGradient>
      <linearGradient id="sintaJacket" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#A855F7" />
        <stop offset="50%" stopColor="#6366F1" />
        <stop offset="100%" stopColor="#3B82F6" />
      </linearGradient>
    </defs>

    {/* Twin Ponytail Hair */}
    <circle cx="152" cy="96" r="24" fill="#1E1B4B" />
    <circle cx="268" cy="96" r="24" fill="#1E1B4B" />

    {/* Dynamic Floating Legs */}
    <path d="M178 256 L136 346 L162 356 L202 268 Z" fill="#0F172A" />
    <path d="M222 256 L256 346 L282 338 L244 256 Z" fill="#1E1B4B" />
    {/* Chunky Cyber Sneakers */}
    <rect x="112" y="338" width="48" height="24" rx="11" transform="rotate(-12 112 338)" fill="#FFFFFF" stroke="#A855F7" strokeWidth="3" />
    <rect x="254" y="332" width="48" height="24" rx="11" transform="rotate(12 254 332)" fill="#FFFFFF" stroke="#38BDF8" strokeWidth="3" />

    {/* Jacket Torso */}
    <path d="M160 152 C166 138, 254 138, 260 152 L268 262 L152 262 Z" fill="url(#sintaJacket)" />
    {/* White Cyber Neck Headphones */}
    <rect x="180" y="138" width="60" height="18" rx="9" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2" />

    {/* Head */}
    <g transform="translate(170, 60)">
      <rect x="12" y="16" width="58" height="64" rx="28" fill="url(#sintaSkin)" />
      <path d="M10 38 C12 12, 36 4, 58 8 C72 12, 74 28, 72 38 C56 26, 28 26, 10 38 Z" fill="#1E1B4B" />
      {/* Cyber Holo Visor */}
      <rect x="16" y="34" width="50" height="18" rx="8" fill="#C084FC" fillOpacity="0.6" stroke="#FFFFFF" strokeWidth="2" />
      <circle cx="30" cy="43" r="3" fill="#1E1B4B" />
      <circle cx="52" cy="43" r="3" fill="#1E1B4B" />
      <path d="M35 60 Q41 68 47 60 Z" fill="#FB7185" />
    </g>

    {/* Floating Global Network Orb between Hands */}
    <circle cx="210" cy="215" r="28" fill="#38BDF8" fillOpacity="0.25" stroke="#38BDF8" strokeWidth="2.5" strokeDasharray="6 4" />
    <circle cx="210" cy="215" r="14" fill="#A855F7" fillOpacity="0.6" stroke="#FFFFFF" strokeWidth="2" />
  </svg>
);

