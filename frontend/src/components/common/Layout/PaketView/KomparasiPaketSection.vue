<script setup>
import { computed } from 'vue'
import { container } from '@/utils/container.js'
import { useAmbilData } from '@/utils/ambilData.js'
import { usePaketAktif } from '@/utils/usePaketAktif.js'
import { formatHarga } from '@/utils/packagesApi.js'
import StatusData from '@/components/common/StatusData.vue'
import KomparasiPaketSkeleton from './KomparasiPaketSkeleton.vue'

const {
  data,
  loading: memuatTabel,
  error: errorTabel,
  muat: muatTabel,
} = useAmbilData('/DataSource/paket/komparasi-paket.json')

const {
  paket: dataPaket,
  loading: memuatPaket,
  error: errorPaket,
  muat: muatPaket,
} = usePaketAktif()

const loading = computed(
  () => memuatTabel.value || memuatPaket.value,
)
const error = computed(
  () => errorTabel.value || errorPaket.value,
)
const kosong = computed(
  () =>
    !data.value?.baris?.length || !dataPaket.value.length,
)

const baris = computed(() => [
  {
    fitur: 'Harga',
    nilai: dataPaket.value.map((paket) =>
      [formatHarga(paket.harga), paket.satuan]
        .filter(Boolean)
        .join(' '),
    ),
  },
  ...(data.value?.baris ?? []).map((item) => ({
    fitur: item.fitur,
    nilai: dataPaket.value.map(
      (paket) => item.nilai?.[paket.name] ?? '-',
    ),
  })),
])

function muatUlang() {
  muatTabel()
  muatPaket()
}
</script>

<template>
  <section class="pb-14 md:pb-20">
    <div :class="container">
      <KomparasiPaketSkeleton v-if="loading" />

      <StatusData
        v-else-if="error || kosong"
        :error="error"
        :kosong="kosong"
        @ulangi="muatUlang"
      />

      <template v-else>
        <div class="mx-auto mb-8 max-w-[42rem] text-center">
          <h2
            class="mb-2 text-[clamp(1.75rem,4vw,2.5rem)] leading-[1.15] font-extrabold text-[#153A2B]"
          >
            {{ data.judul }}
          </h2>
          <p class="text-[0.9rem] text-[#5b6b64]">
            {{ data.deskripsi }}
          </p>
        </div>

        <div
          class="overflow-x-auto rounded-2xl border border-[#dce8e2] bg-white"
        >
          <table
            class="w-full min-w-[42rem] border-collapse text-left text-[0.85rem]"
          >
            <thead>
              <tr class="bg-[#F3FAF6] text-[#153A2B]">
                <th class="px-5 py-4 font-semibold">
                  {{ data.judulKolom }}
                </th>
                <th
                  v-for="paket in dataPaket"
                  :key="paket.id"
                  class="px-5 py-4 text-center font-semibold"
                >
                  {{ paket.name }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="item in baris"
                :key="item.fitur"
                class="border-t border-[#eef2f0]"
              >
                <td
                  class="px-5 py-4 font-medium text-[#153A2B]"
                >
                  {{ item.fitur }}
                </td>
                <td
                  v-for="(nilai, urutan) in item.nilai"
                  :key="urutan"
                  class="px-5 py-4 text-center text-[#5b6b64]"
                >
                  {{ nilai }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
    </div>
  </section>
</template>
