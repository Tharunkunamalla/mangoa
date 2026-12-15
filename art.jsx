import React from "react";
export function Art({ id = "hero", color = "#ff5544", flip = false }) {
  return (
    <svg
      viewBox="0 0 500 530"
      aria-label="Ink illustration of a black cat in a windswept scarf"
      role="img"
    >
      <defs>
        <pattern id={id} width="6" height="6" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1.3" fill="#111" />
        </pattern>
      </defs>
      <rect width="500" height="530" fill="#fffbed" />
      <circle cx="260" cy="244" r="211" fill={color} />
      <path fill={"url(#" + id + ")"} d="M0 280L500 108V530H0Z" opacity=".5" />
      <g fill="#131313" transform={flip ? "translate(500) scale(-1 1)" : ""}>
        {Array.from({ length: 98 }, (_, i) => (
          <path
            key={i}
            transform={"rotate(" + (i * 360) / 98 + " 250 250)"}
            d={
              "M246 -140L250 " +
              (20 + ((i * 31) % 121)) +
              "L" +
              (250 + (i % 11)) +
              " -140Z"
            }
          />
        ))}
        <path d="M-20 530L24 477 5 476 119 407 148 327 128 305 154 307 123 272 145 274 129 246 145 249 154 205 135 75Q188 97 235 148Q285 130 318 144L389 57 394 191 431 231 414 228 447 266 422 260 444 290 401 305 411 313 367 345 471 456 511 472 520 550Z" />
        <path
          fill="#fffbed"
          d="M151 100L202 151 183 144 184 162 171 155 166 182ZM343 145L382 83 378 169 369 149 360 159 364 138ZM183 216Q211 236 282 234Q203 292 183 216M333 224L393 194Q389 254 333 224M295 265L318 261 308 275Z"
        />
        <path d="M225 221l7 30 6-26M362 207l8 19 3-26" />
        <g stroke="#fffbed" fill="none" strokeWidth="3">
          <path d="M309 274q-7 14-22 6m22-6q9 12 20 1M254 277L84 252M249 284L75 309M245 292L122 337M362 259L486 207M363 268L500 253M363 276L487 297M180 443l-53 87m94-106-27 95m134-84 58 95" />
        </g>
        <path
          fill="#ffcc28"
          stroke="#131313"
          strokeWidth="8"
          d="M163 336Q68 272 -20 367L42 354 -16 410Q77 352 153 382L69 419 92 420 -10 493Q82 477 188 395Z M139 318Q290 358 395 300L415 342 400 353 417 368Q351 443 159 408L126 380Z"
        />
        <path d="M139 338Q193 377 306 355Q229 389 139 338M191 401L399 351Q340 398 191 401M324 354L395 321 401 329Z" />
      </g>
    </svg>
  );
}
