<template>
  <section
    class="camera-section min-h-0 lg:h-full flex flex-col justify-between py-1"
    :style="{ '--camera-aspect': String(viewfinderAspect) }"
  >
    <div class="camera-header flex items-center justify-between flex-wrap gap-2 pb-2 border-b border-[#DCE7E8] shrink-0">
      <div class="flex items-center gap-2">
        <h2 class="camera-title font-bold text-base md:text-lg text-[#1C2B22]">Live Camera</h2>
        <span v-if="isCameraReady"
          class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
          <span class="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
          <span>{{ cameraSource === 'canon' ? 'CANON LIVE' : 'LIVE' }}</span>
        </span>
        <span v-else-if="isLoadingCamera"
          class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-bold">
          <span class="w-1.5 h-1.5 rounded-full bg-amber-500 animate-spin"></span>
          <span>MEMUAT</span>
        </span>
        <span v-else-if="cameraError"
          class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200 text-[10px] font-bold">
          <span class="w-1.5 h-1.5 rounded-full bg-red-500"></span>
          <span>ERROR</span>
        </span>
      </div>

      <div ref="settingsMenuRef" class="relative">
        <button
          type="button"
          :aria-expanded="showCameraSettings"
          aria-label="Pengaturan kamera"
          @click="showCameraSettings = !showCameraSettings"
          class="camera-timer-btn relative inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white border border-[#DCE7E8] text-xs font-semibold text-[#486153] hover:text-[#2F523E] hover:bg-gray-50 shadow-2xs transition-all cursor-pointer"
          :class="showCameraSettings ? 'bg-[#EAF2EE] text-[#2F523E] border-[#2F523E]/40' : ''"
          title="Pengaturan kamera, timer, dan mode foto"
        >
          <svg class="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.9" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.325.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 0 1 1.37.49l1.296 2.247a1.125 1.125 0 0 1-.26 1.431l-1.003.827c-.293.241-.438.613-.43.992a7.723 7.723 0 0 1 0 .255c-.008.378.137.75.43.991l1.004.827c.424.35.534.955.26 1.43l-1.298 2.247a1.125 1.125 0 0 1-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.47 6.47 0 0 1-.22.128c-.331.183-.581.495-.644.869l-.213 1.281c-.09.543-.56.94-1.11.94h-2.594c-.55 0-1.019-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 0 1-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 0 1-1.369-.49l-1.297-2.247a1.125 1.125 0 0 1 .26-1.431l1.004-.827c.292-.24.437-.613.43-.991a6.932 6.932 0 0 1 0-.255c.007-.38-.138-.751-.43-.992l-1.004-.827a1.125 1.125 0 0 1-.26-1.43l1.297-2.247a1.125 1.125 0 0 1 1.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.086.22-.128.332-.183.582-.495.644-.869l.214-1.28Z" />
            <path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
          </svg>
          <span class="hidden sm:inline">Pengaturan</span>
          <span
            v-if="canonConnected"
            class="w-2 h-2 rounded-full bg-emerald-500"
            title="Canon DSLR terdeteksi"
          ></span>
        </button>

        <div
          v-show="showCameraSettings"
          class="absolute right-0 top-full mt-1.5 w-68 max-w-[calc(100vw-2rem)] rounded-xl bg-white border border-[#DCE7E8] shadow-lg p-3 z-40 flex flex-col gap-3"
        >
          <div class="flex flex-col gap-1.5">
            <span class="text-[11px] font-bold text-[#1C2B22]">Mode Pemotretan</span>
            <div
              role="group"
              aria-label="Mode pemotretan"
              class="grid grid-cols-2 p-0.5 rounded-lg bg-[#F5F6F8] border border-[#DCE7E8] gap-1"
            >
              <button
                type="button"
                :aria-pressed="captureMode === 'auto'"
                :disabled="isSessionBusy"
                @click="setCaptureMode('auto')"
                class="px-2 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer disabled:opacity-50"
                :class="captureMode === 'auto' ? 'bg-[#2F523E] text-white shadow-2xs' : 'text-[#486153] hover:text-[#2F523E]'"
              >
                Beruntun
              </button>
              <button
                type="button"
                :aria-pressed="captureMode === 'manual'"
                :disabled="isSessionBusy"
                @click="setCaptureMode('manual')"
                class="px-2 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer disabled:opacity-50"
                :class="captureMode === 'manual' ? 'bg-[#2F523E] text-white shadow-2xs' : 'text-[#486153] hover:text-[#2F523E]'"
              >
                Manual
              </button>
            </div>
          </div>

          <div class="flex flex-col gap-1.5">
            <span class="text-[11px] font-bold text-[#1C2B22]">Hitung Mundur</span>
            <div class="grid grid-cols-3 p-0.5 rounded-lg bg-[#F5F6F8] border border-[#DCE7E8] gap-1">
              <button
                v-for="sec in [3, 5, 10]"
                :key="sec"
                type="button"
                :disabled="isSessionBusy"
                @click="timerDuration = sec"
                class="px-2 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer disabled:opacity-50"
                :class="timerDuration === sec ? 'bg-[#2F523E] text-white shadow-2xs' : 'text-[#486153] hover:text-[#2F523E]'"
              >
                {{ sec }} detik
              </button>
            </div>
          </div>

          <div class="flex items-center justify-between gap-2 pt-0.5 border-t border-[#DCE7E8]/70">
            <div class="flex flex-col">
              <span class="text-[11px] font-bold text-[#1C2B22]">Cermin (Flip)</span>
              <span class="text-[10px] text-gray-500">Balik kiri-kanan tampilan</span>
            </div>
            <button
              type="button"
              data-testid="camera-mirror-toggle"
              :aria-pressed="isMirrored"
              :disabled="isSessionBusy"
              @click="toggleMirror"
              class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C2B22]"
              :class="isMirrored ? 'bg-[#2F523E] text-white border-[#2F523E]' : 'bg-[#F5F6F8] text-[#486153] border-[#DCE7E8] hover:text-[#2F523E]'"
            >
              <svg class="w-3.5 h-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" d="M7.5 21 3 16.5m0 0L7.5 12M3 16.5h13.5m0-13.5L21 7.5m0 0L16.5 12M21 7.5H7.5" />
              </svg>
              <span>{{ isMirrored ? 'Aktif' : 'Mati' }}</span>
            </button>
          </div>

          <div v-if="canonConnected || cameraSource === 'canon'" class="flex flex-col gap-1.5 pt-2 border-t border-[#DCE7E8]/70">
            <span class="text-[11px] font-bold text-[#1C2B22]">Sumber Kamera</span>
            <div class="grid grid-cols-2 p-0.5 rounded-lg bg-[#F5F6F8] border border-[#DCE7E8] gap-1">
              <button
                type="button"
                :disabled="isSessionBusy"
                @click="selectCameraSource('webcam')"
                class="px-2 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer disabled:opacity-50"
                :class="cameraSource === 'webcam' ? 'bg-[#2F523E] text-white shadow-2xs' : 'text-[#486153] hover:text-[#2F523E]'"
              >
                Webcam
              </button>
              <button
                type="button"
                :disabled="isSessionBusy || !canonConnected"
                @click="selectCameraSource('canon')"
                class="px-2 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer disabled:opacity-50"
                :class="cameraSource === 'canon' ? 'bg-[#2F523E] text-white shadow-2xs' : 'text-[#486153] hover:text-[#2F523E]'"
              >
                Canon DSLR
              </button>
            </div>
          </div>

          <div class="flex flex-col gap-1.5 pt-2 border-t border-[#DCE7E8]/70">
            <span class="text-[11px] font-bold text-[#1C2B22]">Bingkai Kamera</span>
            <div
              role="group"
              aria-label="Mode tampilan kamera"
              data-testid="camera-display-mode-toggle"
              class="grid grid-cols-2 p-0.5 rounded-lg bg-[#F5F6F8] border border-[#DCE7E8] gap-1"
            >
              <button
                type="button"
                data-testid="camera-mode-template"
                :aria-pressed="displayMode === 'template'"
                :disabled="isSessionBusy"
                @click="setDisplayMode('template')"
                class="px-2 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C2B22]"
                :class="displayMode === 'template' ? 'bg-[#2F523E] text-white shadow-2xs' : 'text-[#486153] hover:text-[#2F523E]'"
              >
                Ikuti Template
              </button>
              <button
                type="button"
                data-testid="camera-mode-default"
                :aria-pressed="displayMode === 'default'"
                :disabled="isSessionBusy"
                @click="setDisplayMode('default')"
                class="px-2 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C2B22]"
                :class="displayMode === 'default' ? 'bg-[#2F523E] text-white shadow-2xs' : 'text-[#486153] hover:text-[#2F523E]'"
              >
                Default 16:9
              </button>
            </div>
            <p class="text-[10px] text-gray-500 leading-snug">
              Ikuti Template menyesuaikan bingkai agar pas dengan lubang strip foto.
            </p>
          </div>
        </div>
      </div>
    </div>

    <div class="camera-filter-bar flex items-center gap-1.5 overflow-x-auto py-1.5 text-xs no-scrollbar shrink-0">
      <span class="text-[11px] font-bold text-gray-500 uppercase tracking-wider mr-1 shrink-0">Filter:</span>
      <button v-for="filter in filterOptions" :key="filter.id" type="button" @click="selectedFilter = filter.id"
        class="camera-filter-btn px-3 py-1 rounded-full text-xs font-semibold transition-all shrink-0 cursor-pointer shadow-2xs"
        :class="selectedFilter === filter.id ? 'bg-[#2F523E] text-white shadow-xs' : 'bg-white text-[#486153] hover:bg-gray-50 border border-[#DCE7E8]'">
        {{ filter.label }}
      </button>
    </div>

    <div
      class="camera-viewfinder-wrapper flex-1 min-h-[220px] lg:min-h-0 w-full my-auto py-1"
      :class="isRetakeCompareVisible ? 'is-retake-compare grid grid-cols-2 gap-2.5 sm:gap-4 items-center justify-items-center' : 'flex items-center justify-center'"
    >
      <div
        v-if="isRetakeCompareVisible"
        data-testid="camera-retake-old-box"
        class="camera-viewfinder-box relative flex items-center justify-center rounded-2xl shadow-lg overflow-hidden bg-[#111A15] border border-[#DCE7E8]"
      >
        <img
          :src="retakePhotoUrl"
          :alt="`Foto Slot ${retakeIndex !== null ? retakeIndex + 1 : ''} Saat Ini`"
          class="w-full h-full object-contain bg-[#111A15]"
        />
        <div class="absolute bottom-2.5 left-2.5 z-10 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/75 text-white text-[11px] font-semibold pointer-events-none">
          <span class="text-[#F59E0B] font-bold">Slot {{ retakeIndex !== null ? retakeIndex + 1 : '' }}</span>
          <span class="text-gray-200">• Foto Lama</span>
        </div>
      </div>

      <div
        data-testid="camera-viewfinder-box"
        :data-display-mode="displayMode"
        class="camera-viewfinder-box relative flex items-center justify-center rounded-2xl shadow-xl transition-all duration-200 motion-reduce:transition-none"
        :class="[
          isRetakeCompareVisible ? '' : 'mx-auto',
          isCameraReady
            ? 'bg-black overflow-hidden border border-black/20'
            : 'bg-[#111A15] border border-[#2F523E]/30 overflow-y-auto no-scrollbar p-2 sm:p-3 lg:p-4'
        ]"
      >
        <div v-if="snapshotError"
          class="absolute top-3 left-3 right-3 z-30 bg-red-600/90 backdrop-blur-sm text-white px-3 py-2 rounded-xl text-xs flex items-center justify-between gap-2 shadow-lg border border-red-400/40">
          <div class="flex items-center gap-2">
            <svg class="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round"
                d="M12 9v3.75m9-.75a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9 3.75h.008v.008H12v-.008Z" />
            </svg>
            <span>{{ snapshotError }}</span>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <button
              v-if="cameraSource === 'canon'"
              type="button"
              @click="selectCameraSource('webcam')"
              class="cursor-pointer rounded-lg bg-white/20 hover:bg-white/30 px-2 py-0.5 text-[11px] font-bold text-white"
            >
              Kembali ke Webcam
            </button>
            <button type="button" @click="snapshotError = null"
              class="cursor-pointer text-white/80 hover:text-white font-bold px-1">✕</button>
          </div>
        </div>

        <div
          v-show="isCameraReady"
          class="camera-video-container w-full h-full flex items-center justify-center"
        >
          <span
            v-if="isRetakeCompareVisible"
            class="absolute top-2.5 left-2.5 z-20 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-black/75 text-white text-[10px] font-bold tracking-wide uppercase pointer-events-none"
          >
            <span class="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
            <span>Kamera Baru</span>
          </span>

          <img
            v-if="cameraSource === 'canon'"
            :src="activeCanonLiveUrl"
            alt="Canon DSLR Live View"
            class="w-full h-full object-cover transition-transform duration-200 motion-reduce:transition-none"
            :class="{ '-scale-x-100': isMirrored }"
            :style="{ filter: filterMap[selectedFilter] || 'none' }"
            @error="handleCanonStreamError"
          />
          <video v-else ref="videoRef" autoplay playsinline muted
            class="w-full h-full object-cover transition-transform duration-200 motion-reduce:transition-none" :class="{ '-scale-x-100': isMirrored }"
            :style="{ filter: filterMap[selectedFilter] || 'none' }"></video>
        </div>

        <div
          v-if="lastCapturedPreviewUrl"
          class="absolute inset-0 z-25 bg-black flex items-center justify-center"
        >
          <img
            :src="lastCapturedPreviewUrl"
            alt="Hasil jepretan terbaru"
            class="w-full h-full object-contain bg-black"
          />
          <div class="absolute bottom-3 left-3 px-2.5 py-1 rounded-lg bg-black/75 text-white text-xs font-semibold pointer-events-none">
            {{ lastCapturedLabel }}
          </div>
        </div>

        <div
          v-else-if="isPreparingNextShot && isCameraReady"
          class="absolute top-3 left-1/2 -translate-x-1/2 z-20 px-3 py-1 rounded-full bg-black/75 text-white text-xs font-semibold whitespace-nowrap pointer-events-none shadow-md"
        >
          Siap-siap Foto {{ Math.min(totalFoto + 1, maxPhotos) }} dari {{ maxPhotos }}...
        </div>

        <div v-if="isLoadingCamera && !isCameraReady && !cameraError"
          class="flex flex-col items-center justify-center text-gray-300 gap-3 p-4 sm:p-6 text-center select-none my-auto">
          <div class="relative flex items-center justify-center">
            <div class="w-11 h-11 sm:w-12 sm:h-12 rounded-full border-2 border-emerald-500/30 border-t-emerald-400 animate-spin"></div>
            <svg class="w-5 h-5 text-emerald-400 absolute" fill="none" viewBox="0 0 24 24" stroke="currentColor"
              stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round"
                d="m15.75 10.5 4.72-4.72a.75.75 0 0 1 1.28.53v11.38a.75.75 0 0 1-1.28.53l-4.72-4.72M4.5 18.75h9a2.25 2.25 0 0 0 2.25-2.25v-9a2.25 2.25 0 0 0-2.25-2.25h-9A2.25 2.25 0 0 0 2.25 7.5v9a2.25 2.25 0 0 0 2.25 2.25Z" />
            </svg>
          </div>
          <div>
            <span class="text-xs sm:text-sm font-semibold text-white block">Menghubungkan ke Kamera...</span>
            <span class="text-[11px] sm:text-xs text-gray-400 mt-0.5 block">Meminta izin dan menyiapkan webcam</span>
          </div>
        </div>

        <div v-else-if="cameraError && !isCameraReady"
          class="camera-error-container flex flex-col items-center justify-center text-center p-2 sm:p-3 max-w-md mx-auto z-10 w-full select-none my-auto">
          <div
            class="camera-error-icon w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-red-500/15 border border-red-500/30 text-red-400 flex items-center justify-center mb-1.5 shadow-lg shrink-0">
            <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round"
                d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z" />
            </svg>
          </div>
          <h3 class="camera-error-title text-white font-bold text-xs sm:text-sm md:text-base tracking-tight mb-1">
            {{ cameraError.title }}
          </h3>

          <p class="camera-error-desc text-gray-300 text-[11px] sm:text-xs leading-relaxed mb-2 max-w-xs sm:max-w-sm">
            {{ cameraError.message }}
          </p>

          <div
            class="camera-error-solution w-full bg-white/10 backdrop-blur-sm border border-white/15 rounded-xl p-2 sm:p-2.5 mb-2 text-left flex items-start gap-2 shadow-xs">
            <svg class="w-4 h-4 text-amber-400 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"
              stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round"
                d="m11.25 11.25.041-.02a.75.75 0 0 1 1.063.852l-.708 2.836a.75.75 0 0 0 1.063.853l.041-.021M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-3.75h.008v.008H12V8.25Z" />
            </svg>
            <div class="text-[11px] text-gray-200 leading-normal">
              <span class="font-semibold text-amber-300 block mb-0.5">Saran Solusi:</span>
              <span>{{ cameraError.actionText }}</span>
            </div>
          </div>

          <div class="flex items-center gap-2 flex-wrap justify-center shrink-0">
            <button type="button" @click="retryCamera" :disabled="isLoadingCamera"
              class="camera-error-btn inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl text-xs font-bold text-white bg-[#2F523E] hover:bg-[#233E2F] active:scale-95 transition-all shadow-md cursor-pointer disabled:opacity-50">
              <svg class="w-3.5 h-3.5" :class="{ 'animate-spin': isLoadingCamera }" fill="none" viewBox="0 0 24 24"
                stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round"
                  d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182m0-4.991v4.99" />
              </svg>
              <span>{{ isLoadingCamera ? 'Mencoba Menghubungkan...' : 'Coba Lagi' }}</span>
            </button>

            <button
              v-if="cameraSource === 'canon'"
              type="button"
              @click="selectCameraSource('webcam')"
              class="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl text-xs font-bold text-white bg-[#CD692C] hover:bg-[#B85820] transition-all cursor-pointer"
            >
              <span>Kembali ke Webcam</span>
            </button>

            <button type="button" @click="showTechDetails = !showTechDetails"
              class="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl text-[11px] font-medium text-gray-400 hover:text-white bg-white/5 hover:bg-white/10 transition-all cursor-pointer">
              <span>{{ showTechDetails ? 'Tutup Detail' : 'Detail Error' }}</span>
            </button>
          </div>

          <div v-if="showTechDetails && cameraError.details"
            class="mt-2.5 w-full p-2.5 bg-black/60 rounded-xl text-left text-[10px] font-mono text-red-300 border border-red-500/20 break-all select-all max-h-32 overflow-y-auto">
            {{ cameraError.details }}
          </div>
        </div>

        <div v-if="isCounting && countdown !== null"
          class="absolute inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center pointer-events-none z-20">
          <div class="text-white text-7xl md:text-8xl font-black font-heading animate-pulse-subtle drop-shadow-2xl">
            {{ countdown }}
          </div>
        </div>

        <div v-if="isCanonBusy"
          class="absolute inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center pointer-events-none z-20">
          <div class="text-white text-sm sm:text-base font-bold drop-shadow-lg">
            Memotret dengan Canon DSLR...
          </div>
        </div>

        <div v-if="isFlash" class="absolute inset-0 bg-white pointer-events-none z-30 transition-opacity duration-300"
          :class="isFlash ? 'opacity-95' : 'opacity-0'"></div>

        <div
          v-if="isCameraReady && isTemplateCircleActive && !lastCapturedPreviewUrl"
          data-testid="camera-circle-guide"
          class="absolute inset-0 pointer-events-none flex items-center justify-center p-2"
        >
          <span class="aspect-square max-h-full max-w-full h-full rounded-full border-2 border-dashed border-white/80"></span>
        </div>
        <div
          v-else-if="isCameraReady && !lastCapturedPreviewUrl"
          class="absolute inset-3 pointer-events-none border border-white/20 rounded-xl flex flex-col justify-between p-2">
          <div class="flex justify-between">
            <span class="w-2.5 h-2.5 border-t-2 border-l-2 border-white/70"></span>
            <span class="w-2.5 h-2.5 border-t-2 border-r-2 border-white/70"></span>
          </div>
          <div class="flex justify-between">
            <span class="w-2.5 h-2.5 border-b-2 border-l-2 border-white/70"></span>
            <span class="w-2.5 h-2.5 border-b-2 border-r-2 border-white/70"></span>
          </div>
        </div>
      </div>
    </div>

    <div class="camera-slot-row flex flex-col gap-1.5 py-1.5 px-0.5 shrink-0 border-t border-[#DCE7E8]/70 mt-1">
      <div class="camera-slot-info flex items-center justify-between text-[11px] font-semibold text-gray-600 px-1 gap-2">
        <span :class="retakeIndex !== null ? 'text-[#CD692C]' : ''">
          {{
            retakeIndex !== null
              ? `Mengulang Slot ${retakeIndex + 1} (klik Batal atau tekan Ambil Ulang)`
              : daftarFoto.length > 0
                ? 'Slot Foto (klik foto untuk ulang):'
                : 'Slot Foto Booth:'
          }}
        </span>
        <span class="text-[10px] text-gray-400 shrink-0">
          {{ daftarFoto.length }} / {{ maxPhotos }} Terisi
        </span>
      </div>

      <div
        class="camera-slot-grid grid gap-2 sm:gap-2.5 lg:gap-3 w-full"
        :style="{ gridTemplateColumns: `repeat(${maxPhotos || 4}, minmax(0, 1fr))` }">
        <button v-for="idx in maxPhotos" :key="idx" type="button"
          :disabled="isSessionBusy || (!daftarFoto[idx - 1] && daftarFoto.length !== idx - 1)"
          @click="daftarFoto[idx - 1] && !isSessionBusy ? $emit('pilihSlot', idx - 1) : null"
          class="camera-slot-btn relative h-16 sm:h-18 lg:h-22 xl:h-24 2xl:h-28 rounded-xl lg:rounded-2xl overflow-hidden border-2 transition-all flex flex-col items-center justify-center shadow-2xs group disabled:cursor-not-allowed"
          :class="[
            retakeIndex === idx - 1
              ? 'border-[#CD692C] ring-2 ring-[#CD692C] ring-offset-2 scale-102 shadow-md cursor-pointer bg-[#FAF0E8]'
              : daftarFoto[idx - 1]
                ? 'border-[#DCE7E8] hover:border-[#2F523E] hover:scale-102 cursor-pointer bg-white'
                : daftarFoto.length === idx - 1
                  ? 'border-[#2F523E] border-dashed bg-white/80 ring-2 ring-[#2F523E]/20'
                  : 'border-[#DCE7E8] border-dashed bg-white/40 text-gray-400'
          ]"
          :title="daftarFoto[idx - 1] ? 'Klik untuk foto ulang slot ke-' + idx : (daftarFoto.length === idx - 1 ? 'Slot yang akan diambil berikutnya' : 'Slot belum terisi')">
          <img v-if="daftarFoto[idx - 1]" :src="daftarFoto[idx - 1]" :alt="'Foto ' + idx"
            class="w-full h-full object-cover transition-transform group-hover:scale-105 duration-200" />

          <div v-if="retakeIndex === idx - 1"
            class="camera-slot-retake absolute inset-0 bg-[#CD692C]/55 flex flex-col items-center justify-center text-white font-bold">
            <span class="text-sm sm:text-base font-black">↺</span>
            <span class="text-[9px] tracking-tight uppercase">Dipilih</span>
          </div>

          <div v-else-if="daftarFoto[idx - 1] && !isSessionBusy"
            class="hidden sm:flex absolute inset-0 bg-black/35 opacity-0 group-hover:opacity-100 transition-opacity items-center justify-center text-white text-[10px] font-bold tracking-wide uppercase pointer-events-none">
            Foto Ulang
          </div>

          <span v-if="daftarFoto[idx - 1] && retakeIndex !== idx - 1"
            class="camera-slot-badge absolute top-1 left-1 px-1.5 py-0.5 rounded-md bg-black/60 backdrop-blur-xs text-white text-[9px] font-bold tracking-tight">
            Slot {{ idx }}
          </span>

          <div v-else-if="!daftarFoto[idx - 1] && daftarFoto.length === idx - 1"
            class="camera-slot-active flex flex-col items-center justify-center gap-0.5 text-[#2F523E]">
            <div
              class="camera-slot-num-circle w-5 h-5 rounded-full bg-[#EAF2EE] flex items-center justify-center font-bold text-[11px] shadow-2xs">
              {{ idx }}
            </div>
            <span class="camera-slot-num-label text-[9px] font-bold uppercase tracking-wider">Aktif</span>
          </div>

          <div v-else-if="!daftarFoto[idx - 1]" class="camera-slot-empty flex flex-col items-center justify-center gap-0.5 text-gray-400">
            <span class="camera-slot-num-text text-xs font-bold text-gray-400">#{{ idx }}</span>
            <span class="camera-slot-num-sub text-[9px] text-gray-400">Kosong</span>
          </div>
        </button>
      </div>
    </div>

    <div class="camera-action-box flex flex-col gap-1.5 pt-1 shrink-0">
      <div v-if="retakeIndex !== null" class="flex items-center gap-2 w-full">
        <button type="button" @click="startCapture" :disabled="!isCameraReady || isSessionBusy || Boolean(cameraError)"
          class="camera-capture-btn flex-1 py-2.5 md:py-3 px-4 rounded-xl font-bold text-xs md:text-sm text-white flex items-center justify-center gap-2 transition-all shadow-sm ring-2 ring-[#CD692C]/30 active:scale-98"
          :class="[
            !isCameraReady || cameraError || isSessionBusy
              ? 'bg-gray-400 cursor-not-allowed opacity-75'
              : 'bg-[#CD692C] hover:bg-[#B85820] cursor-pointer'
          ]">
          <svg class="w-4 h-4 md:w-5 md:h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round"
              d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182m0-4.991v4.99" />
          </svg>
          <span v-if="cameraError">Kamera Bermasalah</span>
          <span v-else-if="isLoadingCamera">Menyiapkan Kamera...</span>
          <span v-else-if="isCanonBusy">Memotret Canon DSLR...</span>
          <span v-else-if="isCounting">Menghitung Mundur ({{ countdown }}s)...</span>
          <span v-else-if="lastCapturedPreviewUrl">Menyimpan Foto Ulang...</span>
          <span v-else>
            <span class="btn-text-full">Ambil Ulang Slot {{ retakeIndex + 1 }}</span>
            <span class="btn-text-short hidden">Foto Ulang</span>
          </span>
          <span v-if="!isSessionBusy && isCameraReady && !cameraError"
            class="hidden sm:inline-block ml-1 px-1.5 py-0.5 rounded bg-white/20 text-white text-[10px] font-mono tracking-tight">
            Spasi
          </span>
        </button>

        <button type="button" @click="batalRetake" :disabled="isCanonBusy"
          class="camera-cancel-retake-btn py-2.5 md:py-3 px-3.5 sm:px-4 rounded-xl font-bold text-xs md:text-sm text-[#486153] hover:text-[#1C2B22] bg-[#F4F8F8] hover:bg-[#E8F0EE] border border-[#DCE7E8] transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 shrink-0 shadow-2xs disabled:opacity-50"
          title="Batalkan foto ulang slot ini">
          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M6 18 18 6M6 6l12 12" />
          </svg>
          <span class="btn-text-full">Batal Ulang</span>
          <span class="btn-text-short hidden">Batal</span>
        </button>
      </div>

      <button
        v-else-if="isAutoSequenceActive"
        type="button"
        :disabled="isCanonBusy"
        @click="cancelCaptureSequence"
        class="camera-capture-btn w-full py-2.5 md:py-3 px-4 rounded-xl font-bold text-xs md:text-sm text-white flex items-center justify-center gap-2 transition-all shadow-sm bg-[#1C2B22] hover:bg-red-700 cursor-pointer disabled:opacity-70"
      >
        <svg class="w-4 h-4 md:w-5 md:h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
          <path stroke-linecap="round" stroke-linejoin="round" d="M6 18 18 6M6 6l12 12" />
        </svg>
        <span v-if="isCanonBusy">Memotret Foto {{ totalFoto + 1 }}/{{ maxPhotos }} (Canon)...</span>
        <span v-else-if="isCounting">Foto {{ totalFoto + 1 }}/{{ maxPhotos }} ({{ countdown }}s) • Hentikan</span>
        <span v-else-if="lastCapturedPreviewUrl">Foto {{ totalFoto }}/{{ maxPhotos }} Tersimpan • Hentikan</span>
        <span v-else>Siap Foto {{ totalFoto + 1 }}/{{ maxPhotos }} • Hentikan</span>
      </button>

      <button
        v-else-if="totalFoto >= maxPhotos"
        type="button"
        @click="$emit('lanjutkan')"
        class="camera-capture-btn w-full py-2.5 md:py-3 px-4 rounded-xl font-bold text-xs md:text-sm text-white flex items-center justify-center gap-2 transition-all shadow-sm bg-[#2F523E] hover:bg-[#233E2F] hover:shadow-md cursor-pointer active:scale-98"
      >
        <svg class="w-4 h-4 md:w-5 md:h-5 text-emerald-200" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5">
          <path stroke-linecap="round" stroke-linejoin="round" d="m4.5 12.75 6 6 9-13.5" />
        </svg>
        <span class="btn-text-full">
          {{ sudahLanjutkan ? 'Hasil Siap — Unduh, Cetak & QR' : 'Semua Foto Lengkap — Lanjutkan ke Hasil →' }}
        </span>
        <span class="btn-text-short hidden">
          {{ sudahLanjutkan ? 'Lihat Hasil' : 'Lanjutkan →' }}
        </span>
      </button>

      <button v-else type="button" @click="startCapture"
        :disabled="!isCameraReady || isSessionBusy || Boolean(cameraError)"
        class="camera-capture-btn w-full py-2.5 md:py-3 px-4 rounded-xl font-bold text-xs md:text-sm text-white flex items-center justify-center gap-2 transition-all shadow-sm active:scale-98"
        :class="[
          cameraError || !isCameraReady
            ? 'bg-gray-400 cursor-not-allowed opacity-75'
            : isSessionBusy
              ? 'bg-[#1C2B22] cursor-wait opacity-90'
              : 'bg-[#2F523E] hover:bg-[#233E2F] hover:shadow-md cursor-pointer'
        ]">
        <svg v-if="cameraError" class="w-4 h-4 md:w-5 md:h-5 text-gray-200" fill="none" viewBox="0 0 24 24"
          stroke="currentColor" stroke-width="2">
          <path stroke-linecap="round" stroke-linejoin="round"
            d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z" />
        </svg>
        <svg v-else-if="!isSessionBusy && isCameraReady" class="w-4 h-4 md:w-5 md:h-5" fill="none"
          viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
          <path stroke-linecap="round" stroke-linejoin="round"
            d="M6.827 6.175A2.31 2.31 0 0 1 5.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 0 0 2.25 2.25h15A2.25 2.25 0 0 0 21.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 0 0-1.134-.175 2.31 2.31 0 0 1-1.64-1.055l-.822-1.316a2.192 2.192 0 0 0-1.736-1.039 48.774 48.774 0 0 0-5.232 0 2.192 2.192 0 0 0-1.736 1.039l-.821 1.316Z" />
          <path stroke-linecap="round" stroke-linejoin="round"
            d="M16.5 12.75a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0ZM18.75 10.5h.008v.008h-.008V10.5Z" />
        </svg>

        <span v-if="cameraError" class="truncate">
          <span class="sm:hidden">Kamera Tidak Tersedia</span>
          <span class="hidden sm:inline">Kamera Tidak Tersedia (Periksa Izin/Perangkat)</span>
        </span>
        <span v-else-if="isLoadingCamera">Menyiapkan Kamera...</span>
        <span v-else-if="isCanonBusy">Memotret Canon DSLR...</span>
        <span v-else-if="isCounting">Menghitung Mundur ({{ countdown }}s)...</span>
        <span v-else-if="lastCapturedPreviewUrl">Foto Tersimpan...</span>
        <span v-else-if="captureMode === 'auto'">
          <span class="btn-text-full">
            {{ totalFoto === 0 ? `Mulai Sesi Foto (${maxPhotos} Foto)` : `Lanjut Beruntun (Foto ${totalFoto + 1}/${maxPhotos})` }}
          </span>
          <span class="btn-text-short hidden">
            {{ totalFoto === 0 ? `Mulai (${maxPhotos} Foto)` : `Lanjut (${totalFoto + 1}/${maxPhotos})` }}
          </span>
        </span>
        <span v-else>
          <span class="btn-text-full">Ambil Foto (Foto {{ totalFoto + 1 }} dari {{ maxPhotos }})</span>
          <span class="btn-text-short hidden">Ambil Foto ({{ totalFoto + 1 }}/{{ maxPhotos }})</span>
        </span>

        <span v-if="!isSessionBusy && isCameraReady && !cameraError"
          class="hidden sm:inline-block ml-1 px-1.5 py-0.5 rounded bg-white/20 text-white text-[10px] font-mono tracking-tight">
          Spasi
        </span>
      </button>

      <div v-if="totalFoto > 0 && retakeIndex === null && !isSessionBusy" class="camera-secondary-actions flex items-center justify-between gap-1 pt-0.5 text-xs">
        <button type="button" @click="$emit('retakeLast')"
          class="camera-btn-retake-last text-[#CD692C] font-semibold hover:underline inline-flex items-center gap-1 cursor-pointer shrink-0">
          <svg class="w-3.5 h-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M9 15 3 9m0 0 6-6M3 9h12a6 6 0 0 1 0 12h-3" />
          </svg>
          <span class="btn-text-full">Foto Ulang Terakhir</span>
          <span class="btn-text-short hidden">Ulang Terakhir</span>
        </button>

        <button type="button" @click="$emit('reset')"
          class="camera-btn-reset text-gray-500 hover:text-red-600 font-medium inline-flex items-center gap-0.5 cursor-pointer shrink-0">
          <span class="btn-text-full">Reset Semua</span>
          <span class="btn-text-short hidden">Reset</span>
        </button>
      </div>
    </div>
  </section>
</template>

<script setup>
import { ref, computed, watch, onMounted, onUnmounted, nextTick } from 'vue'
import { useCanonBridge } from '@/utils/useCanonBridge.js'

const props = defineProps({
  daftarFoto: {
    type: Array,
    default: () => []
  },
  maxPhotos: {
    type: Number,
    default: 4
  },
  totalFoto: {
    type: Number,
    default: 0
  },
  soundEnabled: {
    type: Boolean,
    default: true
  },
  retakeIndex: {
    type: Number,
    default: null
  },
  retakePhotoUrl: {
    type: String,
    default: null
  },
  activeTemplateSlot: {
    type: Object,
    default: null
  },
  sudahLanjutkan: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits([
  'capture',
  'retakeLast',
  'reset',
  'cancelRetake',
  'pilihSlot',
  'lanjutkan',
  'cameraError',
  'cameraReady'
])

const DISPLAY_MODE_STORAGE_KEY = 'prithalize_camera_display_mode'
const MIRROR_MODE_STORAGE_KEY = 'prithalize_camera_mirror_mode'
const CAPTURE_MODE_STORAGE_KEY = 'prithalize_camera_capture_mode'
const DEFAULT_CAMERA_ASPECT = 16 / 9
const MIN_SLOT_ASPECT = 0.45
const MAX_SLOT_ASPECT = 2.4

const loadSavedDisplayMode = () => {
  try {
    const saved = localStorage.getItem(DISPLAY_MODE_STORAGE_KEY)
    return saved === 'default' ? 'default' : 'template'
  } catch {
    return 'template'
  }
}

const loadSavedMirrorMode = () => {
  try {
    const saved = localStorage.getItem(MIRROR_MODE_STORAGE_KEY)
    return saved === 'false' ? false : true
  } catch {
    return true
  }
}

const loadSavedCaptureMode = () => {
  try {
    const saved = localStorage.getItem(CAPTURE_MODE_STORAGE_KEY)
    return saved === 'manual' ? 'manual' : 'auto'
  } catch {
    return 'auto'
  }
}

const videoRef = ref(null)
const settingsMenuRef = ref(null)
const mediaStream = ref(null)
const timerDuration = ref(3)
const isCounting = ref(false)
const countdown = ref(null)
const isFlash = ref(false)
const isMirrored = ref(loadSavedMirrorMode())
const selectedFilter = ref('normal')
const displayMode = ref(loadSavedDisplayMode())
const captureMode = ref(loadSavedCaptureMode())
const showCameraSettings = ref(false)
const isAutoSequenceActive = ref(false)
const isPreparingNextShot = ref(false)
const lastCapturedPreviewUrl = ref(null)
const lastCapturedAspect = ref(null)
const lastCapturedLabel = ref('')

const toggleMirror = () => {
  isMirrored.value = !isMirrored.value
  try {
    localStorage.setItem(MIRROR_MODE_STORAGE_KEY, String(isMirrored.value))
  } catch {
    // Ignore storage quota or private-mode failures.
  }
}

const setDisplayMode = (mode) => {
  const next = mode === 'default' ? 'default' : 'template'
  displayMode.value = next
  try {
    localStorage.setItem(DISPLAY_MODE_STORAGE_KEY, next)
  } catch {
    // Ignore storage quota or private-mode failures.
  }
}

const setCaptureMode = (mode) => {
  const next = mode === 'manual' ? 'manual' : 'auto'
  captureMode.value = next
  try {
    localStorage.setItem(CAPTURE_MODE_STORAGE_KEY, next)
  } catch {
    // Ignore storage quota or private-mode failures.
  }
}

const activeTargetAspect = computed(() => {
  if (displayMode.value === 'template') {
    const slotAspect = Number(props.activeTemplateSlot?.aspect)
    if (Number.isFinite(slotAspect) && slotAspect > 0) {
      return Math.min(MAX_SLOT_ASPECT, Math.max(MIN_SLOT_ASPECT, slotAspect))
    }
  }
  return DEFAULT_CAMERA_ASPECT
})

const isTemplateCircleActive = computed(
  () =>
    displayMode.value === 'template' &&
    props.activeTemplateSlot?.shape === 'circle',
)

const isLoadingCamera = ref(true)
const cameraError = ref(null)
const snapshotError = ref(null)
const showTechDetails = ref(false)

// Sumber kamera: bawaan webcam, Canon DSLR tampil bila bridge lokal terdeteksi
const cameraSource = ref('webcam')
const canonStreamKey = ref(0)
const canonStreamLost = ref(false)
const isProcessingCanon = ref(false)
const {
  canonConnected,
  isCapturingCanon,
  liveStreamUrl,
  probeStatus,
  captureCanonPhoto,
  abortRequests,
} = useCanonBridge()

const isCanonBusy = computed(
  () => isCapturingCanon.value || isProcessingCanon.value,
)

const activeCanonLiveUrl = computed(() =>
  cameraSource.value === 'canon'
    ? `${liveStreamUrl.value}?s=${canonStreamKey.value}`
    : '',
)

const isCameraReady = computed(() =>
  cameraSource.value === 'canon'
    ? canonConnected.value && !canonStreamLost.value
    : Boolean(mediaStream.value),
)

const viewfinderAspect = computed(() => {
  if (lastCapturedPreviewUrl.value && lastCapturedAspect.value) {
    return lastCapturedAspect.value
  }
  return isCameraReady.value ? activeTargetAspect.value : DEFAULT_CAMERA_ASPECT
})

const isSessionBusy = computed(
  () =>
    isCounting.value ||
    isCanonBusy.value ||
    isAutoSequenceActive.value ||
    isPreparingNextShot.value ||
    Boolean(lastCapturedPreviewUrl.value),
)

const isRetakeCompareVisible = computed(
  () =>
    Boolean(props.retakePhotoUrl) &&
    isCameraReady.value &&
    !isCounting.value &&
    !isCanonBusy.value &&
    !lastCapturedPreviewUrl.value,
)

const filterOptions = [
  { id: 'normal', label: 'Normal' },
  { id: 'warm', label: 'Warm' },
  { id: 'mono', label: 'B&W' },
  { id: 'vintage', label: 'Vintage' },
  { id: 'soft', label: 'Soft' }
]

const filterMap = {
  normal: 'none',
  warm: 'sepia(30%) saturate(130%) hue-rotate(-8deg) brightness(102%)',
  mono: 'grayscale(100%) contrast(110%)',
  vintage: 'sepia(45%) contrast(110%) brightness(95%) saturate(85%)',
  soft: 'contrast(95%) brightness(108%) saturate(115%)'
}

let isUnmounted = false
let cameraStartGen = 0
let captureGen = 0
const pendingTimers = new Set()
const pendingWaitResolvers = new Set()
const canvas = document.createElement('canvas')

function scheduleTimer(fn, ms) {
  const id = setTimeout(() => {
    pendingTimers.delete(id)
    if (!isUnmounted) fn()
  }, ms)
  pendingTimers.add(id)
  return id
}

function clearTimers() {
  for (const id of pendingTimers) {
    clearTimeout(id)
  }
  pendingTimers.clear()
}

function waitStep(ms, gen) {
  return new Promise((resolve) => {
    if (isUnmounted || gen !== captureGen) {
      resolve(false)
      return
    }
    const finish = (ok) => {
      pendingWaitResolvers.delete(cancelFn)
      resolve(ok)
    }
    const cancelFn = () => finish(false)
    pendingWaitResolvers.add(cancelFn)
    scheduleTimer(() => {
      finish(!isUnmounted && gen === captureGen)
    }, ms)
  })
}

const cancelCaptureSequence = () => {
  captureGen += 1
  clearTimers()
  for (const cancelFn of Array.from(pendingWaitResolvers)) {
    cancelFn()
  }
  isCounting.value = false
  countdown.value = null
  isFlash.value = false
  isPreparingNextShot.value = false
  isAutoSequenceActive.value = false
  lastCapturedPreviewUrl.value = null
  lastCapturedAspect.value = null
  lastCapturedLabel.value = ''
}

const batalRetake = () => {
  cancelCaptureSequence()
  emit('cancelRetake')
}

function playBeep(isHigh = false) {
  if (!props.soundEnabled) return
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    if (ctx.state === 'suspended') ctx.resume()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(isHigh ? 960 : 540, ctx.currentTime)
    gain.gain.setValueAtTime(0.18, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.13)
  } catch (err) {
    console.debug('Audio beep playback failed:', err)
  }
}

function playShutter() {
  if (!props.soundEnabled) return
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    if (ctx.state === 'suspended') ctx.resume()

    const osc = ctx.createOscillator()
    const oscGain = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(850, ctx.currentTime)
    osc.frequency.exponentialRampToValueAtTime(100, ctx.currentTime + 0.04)
    oscGain.gain.setValueAtTime(0.35, ctx.currentTime)
    oscGain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.05)
    osc.connect(oscGain)
    oscGain.connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.05)

    const bufferSize = ctx.sampleRate * 0.06
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1
    }
    const noise = ctx.createBufferSource()
    noise.buffer = buffer
    const noiseGain = ctx.createGain()
    noiseGain.gain.setValueAtTime(0.4, ctx.currentTime + 0.02)
    noiseGain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.08)
    noise.connect(noiseGain)
    noiseGain.connect(ctx.destination)
    noise.start(ctx.currentTime + 0.02)
  } catch (err) {
    console.debug('Audio shutter playback failed:', err)
  }
}

const startCapture = async () => {
  if (!isCameraReady.value || cameraError.value || isSessionBusy.value) return
  const isRetake = props.retakeIndex !== null
  if (props.totalFoto >= props.maxPhotos && !isRetake) return

  showCameraSettings.value = false
  const gen = ++captureGen
  const runAutoLoop = !isRetake && captureMode.value === 'auto'
  isAutoSequenceActive.value = runAutoLoop

  try {
    while (!isUnmounted && gen === captureGen) {
      const targetLabelNum = isRetake
        ? props.retakeIndex + 1
        : Math.min(props.totalFoto + 1, props.maxPhotos)
      const shotAspect = activeTargetAspect.value

      if (timerDuration.value > 0) {
        isCounting.value = true
        countdown.value = timerDuration.value
        playBeep(false)

        while (countdown.value > 1) {
          const ok = await waitStep(1000, gen)
          if (!ok) return
          countdown.value -= 1
          playBeep(false)
        }

        const finalTickOk = await waitStep(1000, gen)
        if (!finalTickOk) return
        countdown.value = 0
        playBeep(true)
      }

      isCounting.value = false
      countdown.value = null
      lastCapturedAspect.value = shotAspect

      let capturedUrl = null
      if (cameraSource.value === 'canon') {
        capturedUrl = await takeCanonSnapshot()
      } else {
        isFlash.value = true
        playShutter()
        capturedUrl = takeSnapshot()
        await waitStep(240, gen)
        isFlash.value = false
      }

      if (isUnmounted || gen !== captureGen) return

      if (capturedUrl) {
        lastCapturedPreviewUrl.value = capturedUrl
        lastCapturedLabel.value = isRetake
          ? `Slot ${targetLabelNum} diperbarui`
          : `Foto ${targetLabelNum} dari ${props.maxPhotos} tersimpan`

        await nextTick()
        if (isUnmounted || gen !== captureGen) return

        const previewMs = runAutoLoop ? 1100 : 850
        const reviewOk = await waitStep(previewMs, gen)
        lastCapturedPreviewUrl.value = null
        lastCapturedAspect.value = null
        lastCapturedLabel.value = ''
        if (!reviewOk) return
      } else {
        lastCapturedAspect.value = null
        await nextTick()
        if (isUnmounted || gen !== captureGen) return
      }

      const shouldContinueAuto =
        runAutoLoop &&
        !isRetake &&
        props.retakeIndex === null &&
        props.totalFoto < props.maxPhotos &&
        !cameraError.value &&
        !snapshotError.value &&
        isCameraReady.value

      if (!shouldContinueAuto) {
        break
      }

      isPreparingNextShot.value = true
      const prepOk = await waitStep(850, gen)
      isPreparingNextShot.value = false
      if (!prepOk) return
    }
  } finally {
    if (gen === captureGen) {
      isCounting.value = false
      countdown.value = null
      isFlash.value = false
      isPreparingNextShot.value = false
      isAutoSequenceActive.value = false
      lastCapturedPreviewUrl.value = null
      lastCapturedAspect.value = null
      lastCapturedLabel.value = ''
    }
  }
}

const drawCenterCrop = (source, width, height, targetAspect, mirror) => {
  const resolvedAspect =
    Number.isFinite(targetAspect) && targetAspect > 0
      ? targetAspect
      : DEFAULT_CAMERA_ASPECT
  const sourceAspect = width / height
  let srcX = 0
  let srcY = 0
  let srcW = width
  let srcH = height

  if (sourceAspect < resolvedAspect) {
    srcH = Math.round(width / resolvedAspect)
    srcY = Math.round((height - srcH) / 2)
  } else if (sourceAspect > resolvedAspect) {
    srcW = Math.round(height * resolvedAspect)
    srcX = Math.round((width - srcW) / 2)
  }

  canvas.width = srcW
  canvas.height = srcH
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error('Konteks grafis canvas 2D tidak tersedia.')
  }

  ctx.save()
  if (mirror) {
    ctx.translate(canvas.width, 0)
    ctx.scale(-1, 1)
  }

  const filterCss = filterMap[selectedFilter.value]
  if (filterCss && filterCss !== 'none') {
    ctx.filter = filterCss
  }

  ctx.drawImage(source, srcX, srcY, srcW, srcH, 0, 0, canvas.width, canvas.height)
  ctx.restore()
}

const decodeBlobToDrawable = async (blob) => {
  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(blob)
    return {
      source: bitmap,
      width: bitmap.width,
      height: bitmap.height,
      cleanup: () => bitmap.close(),
    }
  }
  const objectUrl = URL.createObjectURL(blob)
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('Gagal membaca file gambar dari kamera Canon.'))
      el.src = objectUrl
    })
    return {
      source: img,
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
      cleanup: () => URL.revokeObjectURL(objectUrl),
    }
  } catch (err) {
    URL.revokeObjectURL(objectUrl)
    throw err
  }
}

const takeCanonSnapshot = async () => {
  if (isProcessingCanon.value) return
  isProcessingCanon.value = true
  snapshotError.value = null
  try {
    const photo = await captureCanonPhoto()
    if (isUnmounted) return
    isFlash.value = true
    playShutter()
    const decoded = await decodeBlobToDrawable(photo.blob)
    try {
      if (isUnmounted) return
      drawCenterCrop(
        decoded.source,
        decoded.width,
        decoded.height,
        activeTargetAspect.value,
        isMirrored.value,
      )
      const snapshotUrl = canvas.toDataURL('image/jpeg', 0.94)
      emit('capture', { url: snapshotUrl })
      scheduleTimer(() => {
        isFlash.value = false
      }, 240)
      return snapshotUrl
    } finally {
      decoded.cleanup()
    }
  } catch (err) {
    isFlash.value = false
    if (isUnmounted || err?.name === 'AbortError') return null
    snapshotError.value =
      err?.message || 'Gagal memotret dengan kamera Canon. Coba lagi atau kembali ke webcam.'
    if (err?.status === 503 || err?.status === 0) {
      canonStreamLost.value = true
      cameraError.value = {
        type: 'canon-disconnected',
        title: 'Kamera Canon Tidak Terhubung',
        message: snapshotError.value,
        actionText:
          'Periksa kabel USB kamera Canon dan aplikasi Prithalize Cam, lalu klik Coba Lagi atau Kembali ke Webcam.',
        details: err?.message || 'Canon bridge unavailable',
      }
      emit('cameraError', cameraError.value)
    }
    return null
  } finally {
    isProcessingCanon.value = false
  }
}

const selectCameraSource = async (nextSource) => {
  if (nextSource === cameraSource.value || isCanonBusy.value) return
  snapshotError.value = null
  cameraError.value = null

  if (nextSource === 'canon') {
    const status = await probeStatus()
    if (isUnmounted) return
    if (!status || status.camera !== 'connected') {
      snapshotError.value =
        'Kamera Canon tidak terdeteksi di bridge lokal. Tetap menggunakan webcam.'
      return
    }
    cameraStartGen += 1
    stopCameraTracks()
    isLoadingCamera.value = false
    canonStreamLost.value = false
    canonStreamKey.value += 1
    cameraSource.value = 'canon'
    emit('cameraReady')
    return
  }

  // Kembali ke webcam: kosongkan src MJPEG Canon lalu mulai ulang getUserMedia
  cameraSource.value = 'webcam'
  canonStreamLost.value = false
  await startCamera()
}

const handleCanonStreamError = () => {
  if (isUnmounted || cameraSource.value !== 'canon' || isCanonBusy.value) return
  canonStreamLost.value = true
  cameraError.value = {
    type: 'canon-stream-lost',
    title: 'Koneksi Live View Canon Terputus',
    message:
      'Stream Live View dari bridge kamera Canon terputus. Kabel kamera mungkin terlepas.',
    actionText:
      'Sambungkan kembali kamera Canon lalu klik Coba Lagi, atau klik Kembali ke Webcam tanpa muat ulang halaman.',
    details: `Stream terputus pada ${liveStreamUrl.value}`,
  }
  emit('cameraError', cameraError.value)
}

const takeSnapshot = () => {
  try {
    if (!videoRef.value || !mediaStream.value) {
      throw new Error('Video kamera belum siap atau stream tidak aktif.')
    }
    const video = videoRef.value
    const width = video.videoWidth || 1280
    const height = video.videoHeight || 720

    if (width === 0 || height === 0) {
      throw new Error('Dimensi frame kamera tidak valid atau video belum termuat.')
    }

    drawCenterCrop(
      video,
      width,
      height,
      activeTargetAspect.value,
      isMirrored.value,
    )

    const snapshotUrl = canvas.toDataURL('image/png')
    emit('capture', {
      url: snapshotUrl
    })
    return snapshotUrl
  } catch (err) {
    console.error('Gagal mengambil snapshot:', err)
    snapshotError.value = err.message || 'Terjadi kesalahan saat memotret'
    scheduleTimer(() => {
      snapshotError.value = null
    }, 4000)
    return null
  }
}

const parseCameraError = (error) => {
  const name = error?.name || ''
  const message = error?.message || ''

  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return {
      type: 'permission',
      title: 'Izin Akses Kamera Ditolak',
      message: 'Website belum diberikan izin untuk mengakses webcam perangkat Anda.',
      actionText: 'Klik ikon gembok / perizinan di sebelah kiri address bar browser, ubah izin Kamera menjadi "Izinkan" (Allow), lalu klik tombol "Coba Lagi".',
      details: `${name}: ${message || 'User denied camera permission'}`
    }
  }

  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return {
      type: 'not-found',
      title: 'Kamera Tidak Ditemukan',
      message: 'Tidak ada perangkat kamera / webcam yang terdeteksi pada sistem Anda.',
      actionText: 'Pastikan webcam eksternal terhubung dengan baik atau kamera laptop aktif dan driver terpasang dengan benar.',
      details: `${name}: ${message || 'No video input devices found'}`
    }
  }

  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return {
      type: 'busy',
      title: 'Kamera Sedang Digunakan',
      message: 'Kamera tidak dapat diakses karena kemungkinan sedang digunakan oleh aplikasi atau browser tab lain.',
      actionText: 'Tutup aplikasi seperti Zoom, Google Meet, OBS, atau tab browser lain yang sedang memakai webcam, lalu klik "Coba Lagi".',
      details: `${name}: ${message || 'Device is already in use or hardware error'}`
    }
  }

  if (name === 'OverconstrainedError' || name === 'ConstraintNotSatisfiedError') {
    return {
      type: 'overconstrained',
      title: 'Resolusi Kamera Tidak Didukung',
      message: 'Kamera Anda tidak mendukung spesifikasi resolusi atau aspek rasio yang diminta sistem.',
      actionText: 'Klik tombol "Coba Lagi" untuk mencoba inisialisasi ulang dengan mode resolusi standar.',
      details: `${name}: ${message || 'Constraints could not be satisfied'}`
    }
  }

  if (name === 'SecurityError') {
    return {
      type: 'security',
      title: 'Akses Kamera Dibatasi',
      message: 'Akses webcam diblokir oleh kebijakan keamanan browser.',
      actionText: 'Pastikan website dibuka melalui koneksi aman HTTPS atau localhost.',
      details: `${name}: ${message || 'Insecure origin or security policy'}`
    }
  }

  return {
    type: 'unknown',
    title: 'Gagal Menghubungkan Kamera',
    message: 'Terjadi kendala saat mencoba mengaktifkan webcam Anda.',
    actionText: 'Periksa perizinan browser dan sambungan perangkat kamera Anda, lalu klik "Coba Lagi".',
    details: `${name || 'Error'}: ${message || 'Terjadi kesalahan sistem saat mengakses kamera'}`
  }
}

const stopCameraTracks = () => {
  if (mediaStream.value) {
    mediaStream.value.getTracks().forEach((track) => track.stop())
    mediaStream.value = null
  }
}

const startCamera = async () => {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    isLoadingCamera.value = false
    cameraError.value = {
      type: 'unsupported',
      title: 'Browser Tidak Mendukung Kamera',
      message: 'Browser ini tidak mendukung fitur WebRTC MediaDevices atau dibuka di lingkungan non-HTTPS.',
      actionText: 'Buka website menggunakan browser modern (Chrome, Edge, Safari, Firefox) melalui HTTPS atau localhost.',
      details: 'navigator.mediaDevices.getUserMedia is undefined'
    }
    emit('cameraError', cameraError.value)
    return
  }

  const startGen = ++cameraStartGen
  stopCameraTracks()

  isLoadingCamera.value = true
  cameraError.value = null

  try {
    let stream
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 1920 },
          height: { ideal: 1080 },
          facingMode: 'user'
        },
        audio: false
      })
    } catch (firstErr) {
      if (firstErr.name === 'OverconstrainedError' || firstErr.name === 'ConstraintNotSatisfiedError') {
        console.warn('Resolusi ideal kamera tidak terpenuhi, beralih ke video standar...')
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false
        })
      } else {
        throw firstErr
      }
    }

    // Hentikan segera bila komponen sudah unmount atau sumber pindah ke Canon saat getUserMedia menunggu
    if (isUnmounted || startGen !== cameraStartGen || cameraSource.value !== 'webcam') {
      stream.getTracks().forEach((track) => track.stop())
      return
    }

    mediaStream.value = stream
    isLoadingCamera.value = false
    cameraError.value = null

    await nextTick()
    if (isUnmounted || startGen !== cameraStartGen || cameraSource.value !== 'webcam') {
      stopCameraTracks()
      return
    }
    if (videoRef.value) {
      videoRef.value.srcObject = stream
    }

    const [videoTrack] = stream.getVideoTracks()
    if (videoTrack) {
      videoTrack.onended = () => {
        if (isUnmounted || cameraSource.value !== 'webcam') return
        mediaStream.value = null
        cameraError.value = {
          type: 'disconnected',
          title: 'Koneksi Kamera Terputus',
          message: 'Perangkat kamera terlepas atau sambungan terputus saat sesi berlangsung.',
          actionText: 'Pastikan kamera kembali terhubung dengan baik, lalu klik tombol "Coba Lagi".',
          details: 'Video track ended unexpectedly'
        }
        emit('cameraError', cameraError.value)
      }

      const capabilities = videoTrack.getCapabilities?.() || {}
      if (capabilities.zoom) {
        try {
          await videoTrack.applyConstraints({
            advanced: [{ zoom: capabilities.zoom.min || 1 }]
          })
        } catch (e) {
          console.debug('Pengaturan hardware zoom:', e)
        }
      }
    }

    if (!isUnmounted && startGen === cameraStartGen && cameraSource.value === 'webcam') {
      emit('cameraReady')
    }
  } catch (error) {
    if (isUnmounted || startGen !== cameraStartGen || cameraSource.value !== 'webcam') {
      return
    }
    console.error('Akses webcam tidak berhasil:', error)
    isLoadingCamera.value = false
    mediaStream.value = null
    cameraError.value = parseCameraError(error)
    emit('cameraError', cameraError.value)
  }
}

const retryCamera = async () => {
  if (cameraSource.value === 'canon') {
    isLoadingCamera.value = true
    cameraError.value = null
    const status = await probeStatus()
    isLoadingCamera.value = false
    if (status && status.camera === 'connected') {
      canonStreamLost.value = false
      canonStreamKey.value += 1
      emit('cameraReady')
    } else {
      canonStreamLost.value = true
      cameraError.value = {
        type: 'canon-disconnected',
        title: 'Kamera Canon Tidak Terhubung',
        message:
          'Bridge kamera Canon belum mendeteksi kamera. Pastikan kamera menyala dan terhubung via USB.',
        actionText:
          'Cek aplikasi Prithalize Cam lalu klik Coba Lagi, atau klik Kembali ke Webcam.',
        details: status?.error || 'Canon bridge not connected',
      }
      emit('cameraError', cameraError.value)
    }
    return
  }
  startCamera()
}

const stopCamera = () => {
  cameraStartGen += 1
  cancelCaptureSequence()
  cameraSource.value = 'webcam'
  stopCameraTracks()
}

const onKeyDown = (e) => {
  if (e.code === 'Escape') {
    if (showCameraSettings.value) {
      showCameraSettings.value = false
      return
    }
    if (isSessionBusy.value && !isCanonBusy.value) {
      e.preventDefault()
      cancelCaptureSequence()
    }
    return
  }

  if (e.code === 'Space' && !e.repeat) {
    const activeEl = document.activeElement
    if (activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA')) {
      return
    }
    if (!isCameraReady.value || cameraError.value || isSessionBusy.value) {
      return
    }
    if (props.totalFoto >= props.maxPhotos && props.retakeIndex === null) {
      return
    }
    e.preventDefault()
    startCapture()
  }
}

const onDocumentClick = (e) => {
  if (
    showCameraSettings.value &&
    settingsMenuRef.value &&
    !settingsMenuRef.value.contains(e.target)
  ) {
    showCameraSettings.value = false
  }
}

watch(
  () => props.daftarFoto.length,
  (newLen, oldLen) => {
    if (newLen === 0 && oldLen > 0) {
      cancelCaptureSequence()
    }
  },
)

watch(
  () => props.maxPhotos,
  () => {
    cancelCaptureSequence()
  },
)

onMounted(() => {
  startCamera()
  probeStatus()
  window.addEventListener('keydown', onKeyDown)
  document.addEventListener('click', onDocumentClick)
})

onUnmounted(() => {
  isUnmounted = true
  abortRequests()
  stopCamera()
  window.removeEventListener('keydown', onKeyDown)
  document.removeEventListener('click', onDocumentClick)
})
</script>

<style scoped>
@keyframes pulse-subtle {

  0%,
  100% {
    transform: scale(1);
    opacity: 1;
  }

  50% {
    transform: scale(1.18);
    opacity: 0.9;
  }
}

.animate-pulse-subtle {
  animation: pulse-subtle 0.85s infinite ease-in-out;
}

.no-scrollbar::-webkit-scrollbar {
  display: none;
}

.no-scrollbar {
  -ms-overflow-style: none;
  scrollbar-width: none;
}

.camera-viewfinder-box {
  --vf-max-h: 360px;
  aspect-ratio: var(--camera-aspect, 1.777778);
  width: min(100%, calc(var(--vf-max-h) * var(--camera-aspect, 1.777778)));
  max-width: 100%;
  max-height: var(--vf-max-h);
  height: auto;
}

@media (min-width: 640px) {
  .camera-viewfinder-box {
    --vf-max-h: 420px;
  }
}

@media (min-width: 768px) {
  .camera-viewfinder-box {
    --vf-max-h: 480px;
  }
}

@media (min-width: 1024px) {
  .camera-viewfinder-box {
    --vf-max-h: clamp(240px, 50dvh, 520px);
    max-height: min(100%, var(--vf-max-h));
  }
}

@media (min-width: 1280px) {
  .camera-viewfinder-box {
    --vf-max-h: clamp(260px, 54dvh, 600px);
    max-height: min(100%, var(--vf-max-h));
  }
}

@media (min-width: 1536px) {
  .camera-viewfinder-box {
    --vf-max-h: clamp(280px, 60dvh, 700px);
    max-height: min(100%, var(--vf-max-h));
  }
}

.camera-viewfinder-wrapper.is-retake-compare .camera-viewfinder-box {
  width: min(100%, calc(var(--vf-max-h) * var(--camera-aspect, 1.777778)));
  max-height: var(--vf-max-h);
}

@media (orientation: landscape) and (max-height: 520px) {
  .camera-section {
    --vh-camera: clamp(210px, 56vh, 245px);
    --vw-camera: min(55vw, calc(var(--vh-camera) * var(--camera-aspect, 1.777778)));
    display: grid !important;
    grid-template-columns: var(--vw-camera) minmax(0, 1fr) !important;
    grid-template-areas:
      "header header"
      "filter filter"
      "viewfinder slots"
      "viewfinder action" !important;
    column-gap: 0.75rem !important;
    row-gap: 0.25rem !important;
    align-items: stretch !important;
    width: 100% !important;
    max-width: 100% !important;
    box-sizing: border-box !important;
    overflow-x: hidden !important;
    height: auto !important;
  }
  .camera-header {
    grid-area: header !important;
    padding-bottom: 0.2rem !important;
    width: 100% !important;
    max-width: 100% !important;
    box-sizing: border-box !important;
  }
  .camera-title {
    font-size: 0.8rem !important;
  }
  .camera-timer-btn {
    padding: 0.1rem 0.35rem !important;
    font-size: 0.65rem !important;
  }
  .camera-filter-bar {
    grid-area: filter !important;
    padding-top: 0.1rem !important;
    padding-bottom: 0.15rem !important;
    font-size: 0.65rem !important;
    width: 100% !important;
    max-width: 100% !important;
    box-sizing: border-box !important;
  }
  .camera-filter-btn {
    padding: 0.1rem 0.45rem !important;
    font-size: 0.65rem !important;
  }
  .camera-viewfinder-wrapper {
    grid-area: viewfinder !important;
    width: var(--vw-camera) !important;
    max-width: var(--vw-camera) !important;
    height: var(--vh-camera) !important;
    min-height: var(--vh-camera) !important;
    max-height: var(--vh-camera) !important;
    padding: 0 !important;
    margin: 0 !important;
    display: flex !important;
    align-items: center !important;
    justify-content: flex-start !important;
    flex-shrink: 0 !important;
  }
  .camera-viewfinder-box {
    width: var(--vw-camera) !important;
    max-width: var(--vw-camera) !important;
    height: var(--vh-camera) !important;
    min-height: var(--vh-camera) !important;
    max-height: var(--vh-camera) !important;
    aspect-ratio: var(--camera-aspect, 1.777778) !important;
    padding: 0 !important;
    margin: 0 !important;
    transition: none !important;
    flex-shrink: 0 !important;
  }
  .camera-viewfinder-wrapper.is-retake-compare {
    display: grid !important;
    grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
    gap: 0.4rem !important;
    align-items: center !important;
    justify-items: center !important;
  }
  .camera-viewfinder-wrapper.is-retake-compare .camera-viewfinder-box {
    width: 100% !important;
    max-width: 100% !important;
    height: auto !important;
    min-height: 0 !important;
    max-height: var(--vh-camera) !important;
  }
  .camera-video-container {
    transition: none !important;
  }
  .camera-error-container {
    padding: 0.5rem !important;
  }
  .camera-error-icon {
    width: 2.25rem !important;
    height: 2.25rem !important;
    margin-bottom: 0.25rem !important;
  }
  .camera-error-title {
    font-size: 0.85rem !important;
    margin-bottom: 0.15rem !important;
  }
  .camera-error-desc {
    font-size: 0.72rem !important;
    margin-bottom: 0.35rem !important;
    line-height: 1.3 !important;
  }
  .camera-error-solution {
    padding: 0.35rem 0.6rem !important;
    margin-bottom: 0.35rem !important;
  }
  .camera-error-btn {
    padding: 0.35rem 0.65rem !important;
    font-size: 0.75rem !important;
  }
  .camera-slot-row {
    grid-area: slots !important;
    border-top-width: 0 !important;
    margin-top: 0 !important;
    padding: 0 !important;
    gap: 0.25rem !important;
    display: flex !important;
    flex-direction: column !important;
    width: 100% !important;
    max-width: 100% !important;
    box-sizing: border-box !important;
  }
  .camera-slot-info {
    font-size: 0.68rem !important;
    padding: 0 0.15rem !important;
    max-width: 100% !important;
  }
  .camera-slot-grid {
    display: grid !important;
    grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
    gap: 0.45rem !important;
    max-width: 100% !important;
    width: 100% !important;
  }
  .camera-slot-btn {
    height: 60px !important;
    border-radius: 0.6rem !important;
    transform: none !important;
  }
  .camera-slot-active .camera-slot-num-circle {
    width: 1.4rem !important;
    height: 1.4rem !important;
    font-size: 0.75rem !important;
  }
  .camera-slot-active .camera-slot-num-label {
    font-size: 0.58rem !important;
    letter-spacing: 0 !important;
    line-height: 1 !important;
  }
  .camera-slot-empty .camera-slot-num-text {
    font-size: 0.8rem !important;
    line-height: 1 !important;
  }
  .camera-slot-empty .camera-slot-num-sub {
    font-size: 0.58rem !important;
    line-height: 1 !important;
  }
  .camera-slot-badge {
    font-size: 0.62rem !important;
    padding: 0.1rem 0.3rem !important;
    top: 0.2rem !important;
    left: 0.2rem !important;
  }
  .camera-slot-retake span {
    font-size: 0.75rem !important;
    line-height: 1.1 !important;
  }
  .camera-action-box {
    grid-area: action !important;
    margin-top: auto !important;
    padding-top: 0.25rem !important;
    gap: 0.25rem !important;
    width: 100% !important;
    max-width: 100% !important;
    box-sizing: border-box !important;
  }
  .camera-capture-btn {
    padding: 0.5rem 0.65rem !important;
    font-size: 0.75rem !important;
    font-weight: 700 !important;
    border-radius: 0.6rem !important;
    width: 100% !important;
    gap: 0.35rem !important;
    white-space: nowrap !important;
  }
  .camera-capture-btn svg {
    width: 1rem !important;
    height: 1rem !important;
    flex-shrink: 0 !important;
  }
  .camera-capture-btn .btn-text-full {
    display: none !important;
  }
  .camera-capture-btn .btn-text-short {
    display: inline !important;
  }
  .camera-cancel-retake-btn {
    padding: 0.5rem 0.65rem !important;
    font-size: 0.75rem !important;
    border-radius: 0.6rem !important;
  }
  .camera-cancel-retake-btn .btn-text-full {
    display: none !important;
  }
  .camera-cancel-retake-btn .btn-text-short {
    display: inline !important;
  }
  .camera-secondary-actions {
    display: flex !important;
    flex-direction: row !important;
    justify-content: space-between !important;
    align-items: center !important;
    gap: 0.35rem !important;
    width: 100% !important;
    padding-top: 0.15rem !important;
  }
  .camera-btn-retake-last {
    font-size: 0.65rem !important;
    line-height: 1 !important;
  }
  .camera-btn-retake-last svg {
    width: 0.8rem !important;
    height: 0.8rem !important;
  }
  .camera-btn-retake-last .btn-text-full {
    display: none !important;
  }
  .camera-btn-retake-last .btn-text-short {
    display: inline !important;
  }
  .camera-btn-reset {
    font-size: 0.65rem !important;
    line-height: 1 !important;
  }
  .camera-btn-reset .btn-text-full {
    display: none !important;
  }
  .camera-btn-reset .btn-text-short {
    display: inline !important;
  }
}
</style>
