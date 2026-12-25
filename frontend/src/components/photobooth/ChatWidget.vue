<template>
  <section
    class="fixed inset-x-2 bottom-[max(0.5rem,env(safe-area-inset-bottom))] z-[60] flex h-[min(34rem,calc(100dvh-1rem-env(safe-area-inset-bottom)))] min-h-0 flex-col overflow-hidden rounded-2xl border border-[#DCE7E8] bg-white shadow-2xl sm:inset-x-auto sm:right-4 sm:bottom-4 sm:h-[min(34rem,calc(100dvh-2rem))] sm:w-[min(23rem,calc(100vw-2rem))]"
    aria-label="Bantuan"
    role="dialog"
    aria-modal="false"
    aria-labelledby="chat-widget-title"
    @keydown.esc="$emit('close')"
  >
    <header
      class="flex shrink-0 items-center justify-between bg-[#2F523E] px-3 py-2.5 text-white sm:px-4 sm:py-3"
    >
      <div class="flex items-center gap-3">
        <div
          class="flex h-9 w-9 items-center justify-center rounded-full bg-white/15"
        >
          <svg
            class="h-5 w-5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            stroke-width="1.8"
            aria-hidden="true"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              d="M9 18h6m-5 3h4m-2-19a7 7 0 0 0-4.1 12.67c.7.5 1.1 1.32 1.1 2.18h6c0-.86.4-1.68 1.1-2.18A7 7 0 0 0 12 2Z"
            />
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              d="M12 5.5v3m-1.5-1.5h3"
            />
          </svg>
        </div>
        <div>
          <h2
            id="chat-widget-title"
            class="text-sm font-bold"
          >
            Bantuan
          </h2>
          <p class="text-[11px] text-white/75">
            Asisten AI
          </p>
        </div>
      </div>
      <button
        type="button"
        @click="$emit('close')"
        class="flex h-11 w-11 items-center justify-center rounded-lg text-white/80 transition hover:bg-white/10 hover:text-white"
        aria-label="Tutup bantuan"
      >
        <svg
          class="h-4 w-4"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          stroke-width="2"
          aria-hidden="true"
        >
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            d="m6 6 12 12M18 6 6 18"
          />
        </svg>
      </button>
    </header>

    <div
      ref="chatBody"
      class="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain bg-[#F7F9F8] p-3 sm:p-4"
      aria-live="polite"
    >
      <div
        class="max-w-[90%] self-start rounded-2xl rounded-tl-md border border-[#E5EAE7] bg-white px-3.5 py-3 text-xs leading-relaxed text-[#435148] shadow-sm"
      >
        Halo! Ada yang bisa saya bantu terkait penggunaan
        Photobooth?
      </div>
      <template
        v-for="(message, index) in messages"
        :key="message.id"
      >
        <div
          v-if="message.type === 'error'"
          class="max-w-[90%] self-start rounded-2xl rounded-tl-md border px-3.5 py-3 text-xs leading-relaxed break-words shadow-sm"
          :class="ALERT_STYLE[message.variant].bubble"
          role="alert"
        >
          <p
            class="flex items-center gap-1.5 font-semibold"
          >
            <IkonSvg
              :nama="ALERT_STYLE[message.variant].ikon"
              class="h-4 w-4 shrink-0"
            />
            {{ message.title }}
          </p>
          <p class="mt-1">{{ message.text }}</p>

          <button
            v-if="message.canRetry && message.prompt"
            type="button"
            :disabled="isSending || !isOnline"
            @click="retryMessage(message, index)"
            class="mt-2 block cursor-pointer rounded-lg border bg-white px-2.5 py-1 text-[11px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-50"
            :class="ALERT_STYLE[message.variant].tombol"
          >
            Coba lagi
          </button>
        </div>

        <div
          v-else
          class="max-w-[90%] rounded-2xl px-3.5 py-3 text-xs leading-relaxed shadow-sm whitespace-pre-line break-words"
          :class="bubbleClass(message.type)"
        >
          {{ message.text }}
        </div>
      </template>

      <div
        v-if="isSending"
        class="self-start rounded-2xl rounded-tl-md border border-[#E5EAE7] bg-white px-3.5 py-3 shadow-sm"
        role="status"
      >
        <span class="sr-only">
          AI sedang mengetik balasan
        </span>
        <span
          class="flex items-center gap-1"
          aria-hidden="true"
        >
          <span
            class="h-1.5 w-1.5 rounded-full bg-[#73917D] animate-bounce motion-reduce:animate-none"
          ></span>
          <span
            class="h-1.5 w-1.5 rounded-full bg-[#73917D] animate-bounce motion-reduce:animate-none [animation-delay:150ms]"
          ></span>
          <span
            class="h-1.5 w-1.5 rounded-full bg-[#73917D] animate-bounce motion-reduce:animate-none [animation-delay:300ms]"
          ></span>
        </span>
      </div>
    </div>

    <p
      v-if="!isOnline"
      role="status"
      class="flex shrink-0 items-center gap-2 border-t border-slate-200 bg-slate-100 px-3 py-2 text-[11px] font-medium text-slate-700"
    >
      <IkonSvg nama="offline" class="h-4 w-4 shrink-0" />
      Kamu sedang offline. Pesan bisa dikirim lagi setelah
      internet tersambung.
    </p>

    <!-- Tamu (belum login): chat AI khusus pengguna
         terautentikasi (FR-013/014), jadi diajak login dulu -->
    <div
      v-if="!sudahLogin"
      class="shrink-0 border-t border-[#E6EBE8] bg-white p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] text-center sm:pb-3"
    >
      <p class="text-xs text-[#526057]">
        Masuk dulu untuk bertanya ke Asisten AI.
      </p>
      <div class="mt-2 flex gap-2">
        <AppButton
          ref="loginLink"
          variant="dark"
          size="sm"
          class="flex-1"
          :to="{
            name: 'login',
            query: { redirect: route.fullPath },
          }"
        >
          Masuk
        </AppButton>
        <AppButton
          variant="outline"
          size="sm"
          class="flex-1"
          :to="{ name: 'register' }"
        >
          Daftar
        </AppButton>
      </div>
    </div>

    <form
      v-else
      class="shrink-0 border-t border-[#E6EBE8] bg-white p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:pb-3"
      @submit.prevent="sendMessage"
    >
      <label for="chat-message" class="sr-only">
        Tulis pertanyaan
      </label>
      <div class="flex items-center gap-2">
        <input
          id="chat-message"
          ref="messageInput"
          v-model="draftMessage"
          type="text"
          autocomplete="off"
          :disabled="isSending"
          :maxlength="MAX_PROMPT_LENGTH"
          placeholder="Tulis pertanyaan..."
          class="h-11 min-w-0 flex-1 rounded-xl border border-[#E1E7E3] bg-[#F7F9F8] px-3 text-base text-[#526057] outline-none placeholder:text-[#98A29B] focus:border-[#73917D] disabled:opacity-60 sm:h-10 sm:text-xs"
        />
        <button
          type="submit"
          :disabled="
            isSending || !isOnline || !draftMessage.trim()
          "
          class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#2F523E] text-white transition hover:bg-[#244430] disabled:cursor-not-allowed disabled:opacity-50 sm:h-10 sm:w-10 cursor-pointer"
          aria-label="Kirim pesan"
        >
          <svg
            class="h-4 w-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            stroke-width="1.8"
            aria-hidden="true"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              d="m5 12 14-7-4.5 14-3-5.5L5 12Z"
            />
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              d="m11.5 13.5 3.5-4"
            />
          </svg>
        </button>
      </div>
    </form>
  </section>
</template>

<script setup>
import { nextTick, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import AppButton from '@/components/common/button/AppButton.vue'
import IkonSvg from '@/components/common/IkonSvg.vue'
import { sendAiChatPrompt } from '@/utils/aiApi.js'
import { isLoggedIn } from '@/utils/authToken.js'
import { getChatErrorInfo } from '@/utils/aiChatError.js'
import { useOnlineStatus } from '@/utils/useOnlineStatus.js'

defineEmits(['close'])

const route = useRoute()
const { isOnline } = useOnlineStatus()

// Warna dan ikon alert per jenis error (dari getChatErrorInfo)
const ALERT_STYLE = {
  error: {
    bubble: 'border-red-200 bg-red-50 text-red-700',
    tombol: 'border-red-300 text-red-700 hover:bg-red-100',
    ikon: 'galat',
  },
  peringatan: {
    bubble: 'border-amber-200 bg-amber-50 text-amber-800',
    tombol:
      'border-amber-300 text-amber-800 hover:bg-amber-100',
    ikon: 'peringatan',
  },
  offline: {
    bubble: 'border-slate-200 bg-slate-100 text-slate-700',
    tombol:
      'border-slate-300 text-slate-700 hover:bg-slate-200',
    ikon: 'offline',
  },
}

const sudahLogin = isLoggedIn()

const draftMessage = ref('')
const messages = ref([])
const isSending = ref(false)
const chatBody = ref(null)
const messageInput = ref(null)
const loginLink = ref(null)

onMounted(() => {
  if (sudahLogin) {
    messageInput.value?.focus()
  } else {
    loginLink.value?.$el?.focus()
  }
})

const EMPTY_REPLY_TEXT =
  'Maaf, AI belum memberikan jawaban. Coba ulangi pertanyaanmu.'

const MAX_PROMPT_LENGTH = 1000

let nextMessageId = 0
function addMessage(message) {
  messages.value.push({ id: nextMessageId++, ...message })
}

function bubbleClass(type) {
  if (type === 'user') {
    return 'self-end rounded-tr-md bg-[#2F523E] text-white'
  }
  return 'self-start rounded-tl-md border border-[#E5EAE7] bg-white text-[#435148]'
}

async function scrollToBottom() {
  await nextTick()
  if (chatBody.value) {
    chatBody.value.scrollTop = chatBody.value.scrollHeight
  }
}

async function askAi(text) {
  isSending.value = true
  scrollToBottom()

  try {
    const result = await sendAiChatPrompt(text)
    const reply = result?.reply?.trim()
    addMessage({
      type: 'ai',
      text: reply || EMPTY_REPLY_TEXT,
    })
  } catch (error) {
    // Isi alert disesuaikan penyebabnya: offline, server mati,
    // kuota/token AI habis, terlalu banyak pertanyaan, dll.
    addMessage({
      type: 'error',
      ...getChatErrorInfo(error, isOnline.value),
      prompt: text,
    })
  } finally {
    isSending.value = false
    scrollToBottom()
  }
}

function sendMessage() {
  const text = draftMessage.value.trim()
  if (!text || isSending.value || !isOnline.value) return

  addMessage({ type: 'user', text })
  draftMessage.value = ''
  askAi(text)
}

function retryMessage(message, index) {
  if (isSending.value || !isOnline.value) return
  messages.value.splice(index, 1)
  askAi(message.prompt)
}
</script>
