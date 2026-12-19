<template>
  <div class="site-background site-still" aria-hidden="true">
    <!--
      The plume from the Main artboard, cropped to its free half (x 560–1200 of
      the 1200 × 760 board) and held still. Colours are the tokens, set through
      style so they follow the appearance; the numbers are only opacities.
    -->
    <svg
      class="site-still-plume"
      viewBox="560 0 640 760"
      preserveAspectRatio="xMidYMin slice"
      focusable="false"
    >
      <defs>
        <filter
          id="site-still-wisp"
          x="-100%"
          y="-100%"
          width="300%"
          height="300%"
          color-interpolation-filters="sRGB"
        >
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.005 0.009"
            numOctaves="4"
            seed="23"
            result="noise"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="noise"
            scale="160"
            xChannelSelector="R"
            yChannelSelector="G"
            result="displaced"
          />
          <feGaussianBlur in="displaced" stdDeviation="3" />
        </filter>
        <filter
          id="site-still-haze"
          x="-100%"
          y="-100%"
          width="300%"
          height="300%"
          color-interpolation-filters="sRGB"
        >
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.003 0.006"
            numOctaves="5"
            seed="5"
            result="noise"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="noise"
            scale="230"
            xChannelSelector="R"
            yChannelSelector="G"
            result="displaced"
          />
          <feGaussianBlur in="displaced" stdDeviation="11" />
        </filter>
        <radialGradient id="site-still-core" cx="50%" cy="46%" r="56%">
          <stop offset="0%" class="site-still-core" stop-opacity="0.94" />
          <stop offset="52%" class="site-still-core" stop-opacity="0.46" />
          <stop offset="100%" class="site-still-core" stop-opacity="0" />
        </radialGradient>
        <radialGradient id="site-still-thin" cx="50%" cy="50%" r="55%">
          <stop offset="0%" class="site-still-veil" stop-opacity="0.44" />
          <stop offset="60%" class="site-still-veil" stop-opacity="0.19" />
          <stop offset="100%" class="site-still-veil" stop-opacity="0" />
        </radialGradient>
        <linearGradient id="site-still-thread" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" class="site-still-core" stop-opacity="0" />
          <stop offset="45%" class="site-still-core" stop-opacity="0.5" />
          <stop offset="100%" class="site-still-core" stop-opacity="0.85" />
        </linearGradient>
      </defs>

      <g filter="url(#site-still-haze)" opacity="0.9">
        <ellipse cx="880" cy="470" rx="290" ry="226" fill="url(#site-still-thin)" />
        <ellipse cx="706" cy="300" rx="176" ry="206" fill="url(#site-still-thin)" />
        <ellipse cx="1090" cy="216" rx="180" ry="140" fill="url(#site-still-thin)" />
      </g>

      <g filter="url(#site-still-wisp)" opacity="0.93">
        <rect x="856" y="-56" width="12" height="356" fill="url(#site-still-thread)" />
        <ellipse cx="874" cy="386" rx="126" ry="92" fill="url(#site-still-core)" />
        <ellipse cx="778" cy="480" rx="80" ry="62" fill="url(#site-still-core)" />
        <ellipse cx="972" cy="496" rx="70" ry="54" fill="url(#site-still-core)" />
        <ellipse cx="906" cy="596" rx="52" ry="40" fill="url(#site-still-core)" />
        <ellipse cx="1064" cy="330" rx="44" ry="34" fill="url(#site-still-core)" />
      </g>
    </svg>
  </div>
</template>

<script setup lang="ts">
/*
 * What remains when the simulation is not running: a still picture of ink, in
 * the same tokens, held below the measured ceiling.
 *
 * The picture is the plume the Main artboard draws, without its drift: the
 * board animates it, and a still ground that moves would be the one thing
 * reduced motion asked us not to do. It sits where the moving ink lands — in the
 * free space beside the column, or below the links on a phone (src/style.css).
 *
 * The ceiling is applied as this element's opacity rather than baked into the
 * gradient stops, so the number in src/style.css is the number on the screen —
 * there is no second place where it could be rounded, softened or forgotten.
 * tools/measure-reading-ground.mjs --still is what produced it. The stops below
 * peak below 1, so the densest point of the picture stays under the ceiling.
 */
</script>
