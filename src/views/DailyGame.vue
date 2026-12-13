<script setup lang="ts">
import { ref, shallowRef } from 'vue'
import type { Dictionary } from '../engine/dictionary'
import { DAILY_MODES, type DailyModeId } from '../game/modes'
import { getDictionary, loadDictionary } from '../data/words'
import { getDateKey } from '../engine/seed'
import DailySession from './DailySession.vue'

// Resolves the day's shape and its word list (5 letters are bundled, so the
// classic modes start at once; other lengths load first), then hands over to
// DailySession. The parent re-creates this component when the mode changes.
const props = defineProps<{ mode: DailyModeId }>()
const emit = defineEmits<{ 'change-mode': [DailyModeId] }>()

const dateKey = getDateKey()
const spec = DAILY_MODES[props.mode].specFor(dateKey)
const dictionary = shallowRef<Dictionary | null>(getDictionary(spec.wordLength) ?? null)
if (!dictionary.value) void loadDictionary(spec.wordLength).then((d) => (dictionary.value = d))

const session = ref<InstanceType<typeof DailySession> | null>(null)
defineExpose({ openStats: () => session.value?.openStats(), reset: () => session.value?.reset() })
</script>

<template>
  <DailySession
    v-if="dictionary"
    ref="session"
    :mode="mode"
    :date-key="dateKey"
    :spec="spec"
    :dictionary="dictionary"
    @change-mode="emit('change-mode', $event)"
  />
</template>
