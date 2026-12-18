<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  Check,
  AlertTriangle,
  Clock3,
  Copy,
  DoorOpen,
  MessageCircle,
  Play,
  Plus,
  RotateCcw,
  Send,
  Undo2,
  Users,
  History,
  X,
} from 'lucide-vue-next'
import SegmentedControl from '../../components/SegmentedControl.vue'
import CollapsePanel from '../../components/CollapsePanel.vue'
import GameFullscreenButton from '../GameFullscreenButton.vue'
import OnlineBoard from './OnlineBoard.vue'
import RaceBoard from './RaceBoard.vue'
import UnoGame from './UnoGame.vue'
import BilliardsGame from '../BilliardsGame.vue'
import TurnstileWidget from './TurnstileWidget.vue'
import RoomLeaveConfirm from './RoomLeaveConfirm.vue'
import { useGameRoom } from './useGameRoom'
import { useRoomChat } from './useRoomChat'
import type { OnlineKind, RoomSettings } from './types'
const props = defineProps<{ kind: OnlineKind }>()
const emit = defineEmits<{ left: [] }>()
const { room, self, host, error, status, session, pending, enter, send, leave, reconnect } =
  useGameRoom(props.kind)
const operation = ref<'create' | 'join'>('create'),
  name = ref(''),
  code = ref(''),
  verified = ref(''),
  chatText = ref(''),
  eventsOpen = ref(false),
  copied = ref(false),
  widget = ref<InstanceType<typeof TurnstileWidget>>(),
  leaveConfirm = ref<InstanceType<typeof RoomLeaveConfirm>>()
const { chatOpen, chatLog, unreadCount, preview, atBottom, onScroll, showLatest, toggleChat } =
  useRoomChat(room, self)
const dock = ref<HTMLElement>()
const surface = ref<HTMLElement>()
let dockObserver: ResizeObserver | undefined
const now = ref(Date.now())
let tick: ReturnType<typeof setInterval> | undefined
// SSR renders UNO's room view too; only a mounted browser needs a live clock.
onMounted(() => {
  dockObserver = new ResizeObserver(() => {
    if (dock.value)
      surface.value?.style.setProperty('--room-dock-height', `${dock.value.offsetHeight}px`)
  })
  if (dock.value) dockObserver.observe(dock.value)
  tick = setInterval(() => {
    now.value = Date.now()
  }, 1000)
})
watch(
  dock,
  (element) => {
    dockObserver?.disconnect()
    if (element) dockObserver?.observe(element)
  },
  { flush: 'post' },
)
const serverOffset = ref(0)
watch(
  () => room.value?.serverTime,
  (value) => {
    if (value) {
      serverOffset.value = value - Date.now()
      now.value = Date.now()
    }
  },
)
let copyTimer: ReturnType<typeof setTimeout> | undefined
const capacity = computed(() => (props.kind === 'doudizhu' ? 3 : props.kind === 'uno' ? 4 : 2))
const seats = computed(() =>
  Array.from({ length: capacity.value }, (_, seat) =>
    room.value?.players.find((p) => p.seat === seat),
  ),
)
const canStart = computed(
  () =>
    host.value &&
    room.value?.phase !== 'playing' &&
    room.value?.players.filter((p) => !p.bot).every((p) => p.ready && p.connected) &&
    (props.kind === 'doudizhu' ||
      (props.kind === 'uno'
        ? (() => {
            const humans = room.value?.players.filter((p) => !p.bot).length ?? 0
            return humans >= 2 && humans <= 4
          })()
        : room.value?.players.filter((p) => !p.bot).length === 2)),
)
const connected = computed(() => status.value === 'online')
const turnPlayer = computed(() =>
  room.value?.players.find((p) => p.seat === room.value?.game?.turn),
)
const turnText = computed(() => {
  if (status.value === 'replaced') return '席位在另一标签页使用'
  if (!connected.value)
    return status.value === 'idle'
      ? '连接已中断'
      : status.value === 'retrying'
        ? '正在重新连接…'
        : '正在连接房间…'
  if (room.value?.pauseUntil) return '等待玩家重连'
  if (room.value?.game?.billiardPlayback) return '球正在滚动'
  if (room.value?.phase !== 'playing')
    return room.value?.phase === 'finished' ? '本局结束，准备再来一局' : '等朋友一起准备'
  if (room.value.game?.status === 'setup') return '双方正在布阵'
  if (room.value.game?.status === 'scoring') return '双方核对死子与地盘'
  if (room.value.game?.race) return '竞速进行中，先合成 2048 者胜'
  return turnPlayer.value?.id === self.value?.id
    ? '轮到你了'
    : (turnPlayer.value?.name ?? '对手') + '的回合'
})
const remaining = computed(() =>
  room.value?.deadline && !room.value.game?.billiardPlayback
    ? Math.max(0, Math.ceil((room.value.deadline - now.value - serverOffset.value) / 1000))
    : null,
)
const pauseRemaining = computed(() =>
  room.value?.pauseUntil
    ? Math.max(0, Math.ceil((room.value.pauseUntil - now.value - serverOffset.value) / 1000))
    : null,
)
const proposalRemaining = computed(() =>
  room.value?.proposal
    ? Math.max(
        0,
        Math.ceil((room.value.proposal.expiresAt - now.value - serverOffset.value) / 1000),
      )
    : 0,
)
const myTurn = computed(
  () =>
    connected.value &&
    room.value?.phase === 'playing' &&
    !room.value.pauseUntil &&
    (props.kind === 'twenty48' || turnPlayer.value?.id === self.value?.id),
)
const timeTone = computed(() =>
  remaining.value !== null && connected.value && !room.value?.pauseUntil
    ? remaining.value <= 5
      ? 'danger'
      : remaining.value <= 10
        ? 'warning'
        : ''
    : '',
)
const warningText = computed(() => {
  if (!timeTone.value) return ''
  if (remaining.value === 0) return '时间已到，正在同步对局结果…'
  if (props.kind === 'twenty48') return `对局还剩 ${remaining.value} 秒，时间到后按得分结算。`
  return myTurn.value
    ? `你还剩 ${remaining.value} 秒，超时后电脑会代操作一步。`
    : `${turnPlayer.value?.name ?? '对手'}还剩 ${remaining.value} 秒，超时后电脑会代操作一步。`
})
const events = computed(() => room.value?.events ?? [])
const latestEvent = computed(() => events.value.at(-1))
const dismissedEvent = ref('')
const banner = computed(() => {
  if (error.value) return { text: error.value, tone: 'danger', error: true }
  if (!connected.value)
    return { text: '正在恢复房间连接；席位会保留 3 分钟。', tone: 'warning', error: false }
  if (pauseRemaining.value !== null)
    return {
      text: `正在等朋友回来，剩余 ${pauseRemaining.value} 秒；对局已暂停。`,
      tone: 'warning',
      error: false,
    }
  if (warningText.value) return { text: warningText.value, tone: timeTone.value, error: false }
  const event = latestEvent.value
  if (
    event &&
    event.id !== dismissedEvent.value &&
    now.value + serverOffset.value - event.at < 10000
  )
    return { text: event.text, tone: event.tone, error: false }
  return null
})
const waitingPlayers = computed(() =>
  room.value?.players
    .filter((p) => !p.bot && !room.value?.proposal?.accepted.includes(p.id))
    .map((p) => p.name)
    .join('、'),
)
const startHint = computed(() => {
  const humans = room.value?.players.filter((p) => !p.bot) ?? []
  if (!connected.value) return '等待连接恢复后再准备。'
  if (props.kind !== 'doudizhu' && humans.length < 2) return '分享房间号，等待至少一位朋友加入。'
  if (humans.some((p) => !p.connected)) return '等待离线的朋友重新连接。'
  if (!self.value?.ready) return '先点击「我准备好了」。'
  const waiting = humans.filter((p) => !p.ready).map((p) => p.name)
  if (waiting.length) return `等待${waiting.join('、')}准备。`
  return host.value ? '大家都准备好了，可以开始对局。' : '你已准备，等待房主开始对局。'
})
function dismissBanner() {
  if (error.value) error.value = ''
  else dismissedEvent.value = latestEvent.value?.id ?? ''
}
function eventTime(at: number) {
  return new Date(at).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
}
const undoBlocked = computed(
  () =>
    props.kind === 'doudizhu' ||
    props.kind === 'twenty48' ||
    props.kind === 'uno' ||
    (props.kind === 'junqi' && room.value?.settings.junqi === 'hidden'),
)
async function submit() {
  if (!verified.value) return
  await enter(
    name.value.trim(),
    verified.value,
    operation.value === 'join' ? code.value.trim() : undefined,
  )
  verified.value = ''
  widget.value?.reset()
}
function updateSettings(settings: RoomSettings) {
  send({ type: 'settings', settings })
}
const leaveMessage = computed(() => {
  if (room.value?.players.filter((player) => !player.bot).length === 1)
    return '房间里只剩你，离开后会清空房间和聊天。'
  const consequence =
    room.value?.phase === 'playing'
      ? props.kind === 'doudizhu' || props.kind === 'uno' || props.kind === 'twenty48'
        ? '当前席位将由电脑接管。'
        : '离开后，当前对局将判你负。'
      : '离开后会释放你的席位。'
  return consequence + (host.value ? '房主身份会转交给其他真人玩家。' : '')
})
async function requestLeave() {
  if (session.value) {
    await nextTick()
    void leaveConfirm.value?.show()
  } else emit('left')
}
function confirmLeave() {
  leave()
  emit('left')
}
defineExpose({ requestLeave })
async function copyCode() {
  if (!room.value) return
  try {
    await navigator.clipboard.writeText(room.value.code)
    copied.value = true
    if (copyTimer) clearTimeout(copyTimer)
    copyTimer = setTimeout(() => {
      copied.value = false
    }, 1800)
  } catch {
    error.value = '暂时无法复制，请手动选取房间号。'
  }
}
function postChat() {
  if (chatText.value.trim() && send({ type: 'chat', text: chatText.value.trim() }))
    chatText.value = ''
}
onBeforeUnmount(() => {
  dockObserver?.disconnect()
  clearInterval(tick)
  if (copyTimer) clearTimeout(copyTimer)
})
</script>

<template>
  <div
    class="game-layout room-layout"
    :class="{
      'dd-layout': kind === 'doudizhu',
      'billiard-layout': kind === 'billiards',
      'has-game': !!room?.game,
    }"
  >
    <section
      ref="surface"
      class="game-surface room-surface"
      :class="{
        'doudizhu-surface': kind === 'doudizhu' && room?.game,
        'strategy-surface': kind !== 'doudizhu',
        'room-billiards': kind === 'billiards',
      }"
      aria-label="联机房间"
    >
      <template v-if="!session">
        <header class="room-entry-heading">
          <span class="room-entry-icon"><Users :size="24" aria-hidden="true" /></span>
          <div>
            <p class="overline">PLAY TOGETHER</p>
            <h2>分享一个号码，<span>一起开局。</span></h2>
            <p>无需登录，叫上朋友来玩一会儿。</p>
          </div>
        </header>
        <div class="room-entry-grid">
          <form class="room-entry-form" @submit.prevent="submit">
            <SegmentedControl
              v-model="operation"
              :options="[
                { value: 'create', label: '创建房间' },
                { value: 'join', label: '加入房间' },
              ]"
              label="房间操作"
            />
            <label class="room-field"
              >你的昵称<input
                v-model="name"
                name="nickname"
                maxlength="16"
                autocomplete="nickname"
                placeholder="朋友怎么称呼你？"
                required
            /></label>
            <label v-if="operation === 'join'" class="room-field"
              >6 位数字房间号<input
                v-model="code"
                name="room-code"
                inputmode="numeric"
                pattern="[1-9][0-9]{5}"
                maxlength="6"
                autocomplete="off"
                placeholder="输入朋友分享的号码"
                required
            /></label>
            <TurnstileWidget
              ref="widget"
              :action="operation === 'create' ? 'room_create' : 'room_join'"
              @verified="verified = $event"
            />
            <p v-if="error" class="room-feedback room-entry-error" role="alert">{{ error }}</p>
            <button
              class="game-button room-primary room-entry-submit"
              :disabled="pending || !verified"
            >
              <Plus v-if="operation === 'create'" :size="16" aria-hidden="true" /><DoorOpen
                v-else
                :size="16"
                aria-hidden="true"
              />{{ pending ? '正在进入…' : operation === 'create' ? '创建房间' : '加入房间' }}
            </button>
          </form>
          <div class="room-entry-notes">
            <p class="overline">A FRIENDLY ROUND</p>
            <h3>从准备开始，慢慢玩。</h3>
            <ol>
              <li>房主把房间号分享给朋友。</li>
              <li>所有真人准备后，由房主开局。</li>
              <li>
                {{
                  kind === 'doudizhu'
                    ? '1～3 位真人都能玩，空位由电脑补足。'
                    : kind === 'uno'
                      ? '2～4 位真人各自为战，先出完手牌获胜。'
                      : kind === 'twenty48'
                        ? '两位真人各自开一块棋盘，同时比拼。'
                        : '两位真人一人一方，轮流操作。'
                }}
              </li>
            </ol>
            <p>房主可设置每步限时和悔棋规则。掉线后保留 3 分钟重连时间，刷新不会立即丢失席位。</p>
          </div>
        </div>
      </template>
      <template v-else>
        <div ref="dock" class="room-dock">
          <div class="game-toolbar room-toolbar">
            <div class="game-stats">
              <div class="room-turn" :class="{ 'is-mine': myTurn }">
                <span>{{ host ? '你是房主' : '朋友对局' }}</span
                ><strong class="strategy-turn" role="status">{{ turnText }}</strong>
              </div>
              <div v-if="remaining !== null" class="room-clock" :data-tone="timeTone">
                <span>{{ kind === 'twenty48' ? '对局剩余' : '本步剩余' }}</span
                ><strong
                  ><Clock3 :size="16" aria-hidden="true" />{{ remaining }}<small> 秒</small></strong
                >
              </div>
            </div>
            <div class="game-actions">
              <button
                class="room-number"
                :aria-label="copied ? '房间号已复制' : '复制房间号 ' + (room?.code ?? session.code)"
                @click="copyCode"
              >
                {{ copied ? '已复制' : (room?.code ?? session.code)
                }}<Check v-if="copied" :size="16" /><Copy v-else :size="16" />
              </button>
              <button
                v-if="room"
                class="game-button room-chat-toggle"
                :aria-expanded="chatOpen"
                aria-controls="room-chat-panel"
                @click="toggleChat"
              >
                <MessageCircle :size="16" />房间聊天<span v-if="unreadCount" class="room-unread"
                  >{{ unreadCount > 99 ? '99+' : unreadCount
                  }}<span class="sr-only">条未读</span></span
                >
              </button>
              <button
                v-if="room?.game"
                class="game-button"
                :disabled="pending || !connected || undoBlocked || !room.game.canUndo"
                @click="send({ type: 'undo' })"
              >
                <Undo2 :size="16" />悔棋
              </button>
              <div class="game-restart-actions">
                <button
                  v-if="room?.phase === 'playing'"
                  class="game-button"
                  :disabled="
                    pending || !connected || !!room.proposal || !!room.game?.billiardPlayback
                  "
                  @click="send({ type: 'restart' })"
                >
                  <RotateCcw :size="16" />申请重开</button
                ><GameFullscreenButton />
              </div>
              <RoomLeaveConfirm
                ref="leaveConfirm"
                :message="leaveMessage"
                @confirm="confirmLeave"
              />
            </div>
          </div>
          <div v-if="banner" class="room-feedback room-banner" :data-tone="banner.tone">
            <AlertTriangle
              v-if="banner.tone === 'warning' || banner.tone === 'danger'"
              :size="18"
              aria-hidden="true"
            />
            <Check v-else :size="18" aria-hidden="true" />
            <p
              :role="banner.error ? 'alert' : 'status'"
              :aria-live="warningText || pauseRemaining !== null ? 'off' : undefined"
            >
              {{ banner.text }}
            </p>
            <button v-if="!connected" class="game-button" @click="reconnect">重新连接</button>
            <button
              v-else-if="banner.error || (latestEvent && !warningText && pauseRemaining === null)"
              class="game-button room-banner-dismiss"
              aria-label="收起这条提示"
              @click="dismissBanner"
            >
              <X :size="16" />
            </button>
          </div>
          <p v-if="status === 'replaced'" class="room-help">
            重新连接会将席位切回此标签页，请只保留一个标签页游玩。
          </p>
          <button v-if="preview && !chatOpen" class="room-chat-preview" @click="toggleChat">
            <MessageCircle :size="16" /><strong>{{ preview.name }}</strong
            ><span>{{ preview.text }}</span
            ><small>查看消息</small>
          </button>
          <div v-if="room?.proposal" class="room-proposal">
            <div class="room-proposal-heading">
              <p role="status">
                {{ room.players.find((p) => p.id === room?.proposal?.requester)?.name }}申请{{
                  room.proposal.type === 'undo' ? '悔棋' : '重新开局'
                }}。{{
                  room.proposal.accepted.includes(room.selfId)
                    ? '正在等待其他玩家答复。'
                    : '是否同意？'
                }}
              </p>
              <span class="room-proposal-clock" role="timer" aria-live="off">{{
                proposalRemaining ? `剩余 ${proposalRemaining} 秒` : '等待同步结果…'
              }}</span>
            </div>
            <div class="game-actions">
              <template v-if="!room.proposal.accepted.includes(room.selfId)">
                <button
                  class="game-button room-primary"
                  :disabled="pending || !connected || !proposalRemaining"
                  @click="send({ type: 'answer', proposalId: room.proposal.id, accept: true })"
                >
                  同意
                </button>
                <button
                  class="game-button"
                  :disabled="pending || !connected || !proposalRemaining"
                  @click="send({ type: 'answer', proposalId: room.proposal.id, accept: false })"
                >
                  拒绝
                </button>
              </template>
              <span class="room-proposal-hint"
                >等待{{ waitingPlayers }}；本步仍计时，继续操作会撤销申请。</span
              >
            </div>
          </div>
        </div>
        <span class="sr-only" role="status">{{
          timeTone === 'danger'
            ? '时间所剩不多，请尽快操作。'
            : timeTone === 'warning'
              ? '即将超时，请留意剩余时间。'
              : ''
        }}</span>
        <span class="sr-only" role="status">{{
          preview && !chatOpen ? `${preview.name}发来新消息。` : ''
        }}</span>
        <div class="room-content">
          <div class="room-play-area">
            <UnoGame
              v-if="room?.game?.uno && self"
              :game="room.game"
              :players="room.players"
              :seat="self.seat"
              :enabled="connected && !room.pauseUntil && room.phase === 'playing'"
              :pending="pending"
              @action="send"
            />
            <RaceBoard
              v-else-if="room?.game?.race && self"
              :game="room.game"
              :players="room.players"
              :seat="self.seat"
              :remaining="remaining"
              :enabled="connected && !room.pauseUntil && room.phase === 'playing'"
              @action="send"
            />
            <BilliardsGame
              v-else-if="room?.game?.billiards && self"
              :online="{
                state: room.game.billiards,
                playback: room.game.billiardPlayback,
                seat: self.seat as 0 | 1,
                names: [seats[0]?.name ?? '先手方', seats[1]?.name ?? '后手方'],
                enabled: connected && !room.pauseUntil && room.phase === 'playing',
                pending,
                serverTime: room.serverTime,
              }"
              @action="send"
            />
            <OnlineBoard
              v-else-if="room?.game && self"
              :key="room.kind"
              :kind="room.kind"
              :game="room.game"
              :players="room.players"
              :seat="self.seat"
              :enabled="connected && !room.pauseUntil && room.phase === 'playing'"
              :pending="pending"
              @action="send"
            />
          </div>
          <aside class="room-sidebar" aria-label="房间信息与消息">
            <div class="room-seats">
              <article
                v-for="(player, index) in seats"
                :key="index"
                class="room-seat"
                :class="{
                  'is-ready': player?.ready,
                  'is-current':
                    room?.phase === 'playing' &&
                    !room.game?.billiardPlayback &&
                    room.game?.turn === index,
                }"
              >
                <span class="room-avatar">{{ player?.name.slice(0, 1) ?? '?' }}</span>
                <div>
                  <strong
                    >{{ player?.name ?? (kind === 'doudizhu' ? '电脑候补' : '等待朋友加入')
                    }}<small v-if="player?.id === room?.hostId">房主</small></strong
                  ><span>{{
                    player
                      ? player.bot
                        ? '电脑玩家'
                        : !player.connected
                          ? player.auto
                            ? '电脑托管'
                            : '暂时离线'
                          : room?.phase === 'playing'
                            ? index === self?.seat
                              ? '我方'
                              : '对方'
                            : player.ready
                              ? '已准备'
                              : '未准备'
                      : kind === 'doudizhu'
                        ? '开局时自动补足'
                        : '分享房间号邀请'
                  }}</span>
                </div>
                <Check v-if="player?.ready && room?.phase !== 'playing'" :size="18" />
              </article>
            </div>
            <template v-if="room && room.phase !== 'playing'">
              <fieldset
                v-if="kind !== 'twenty48'"
                class="room-settings"
                :disabled="!host || !connected || pending"
              >
                <legend>房间设置</legend>
                <div>
                  <label class="room-field"
                    >每步时限<select
                      :value="room.settings.turnSeconds"
                      @change="
                        updateSettings({
                          ...room.settings,
                          turnSeconds: Number(
                            ($event.target as HTMLSelectElement).value,
                          ) as RoomSettings['turnSeconds'],
                        })
                      "
                    >
                      <option :value="0">不限时</option>
                      <option :value="30">30 秒</option>
                      <option :value="60">60 秒</option>
                      <option :value="120">120 秒</option>
                    </select></label
                  ><label class="room-field"
                    >悔棋规则<select
                      :value="undoBlocked ? 'disabled' : room.settings.undo"
                      :disabled="undoBlocked"
                      @change="
                        updateSettings({
                          ...room.settings,
                          undo: ($event.target as HTMLSelectElement).value as RoomSettings['undo'],
                        })
                      "
                    >
                      <option value="enabled">启用 · 直接悔棋</option>
                      <option value="ask">询问 · 对手同意</option>
                      <option value="disabled">禁用</option>
                    </select></label
                  ><label v-if="kind === 'junqi'" class="room-field"
                    >军旗玩法<select
                      :value="room.settings.junqi"
                      @change="
                        updateSettings({
                          ...room.settings,
                          junqi: ($event.target as HTMLSelectElement)
                            .value as RoomSettings['junqi'],
                        })
                      "
                    >
                      <option value="open">明棋</option>
                      <option value="hidden">暗棋</option>
                    </select></label
                  >
                </div>
              </fieldset>
              <p class="room-help">
                {{ host ? '修改设置后，所有真人需要重新准备。' : '房主可在开局前调整设置。'
                }}{{
                  undoBlocked
                    ? kind === 'twenty48'
                      ? '2048 竞速不限步数、不设悔棋，全凭手速与规划。'
                      : kind === 'uno'
                        ? 'UNO 不设悔棋，出牌前想清楚。'
                        : '斗地主和暗棋军旗不支持悔棋。'
                    : ''
                }}
              </p>
              <p id="room-start-hint" class="room-start-hint" role="status">{{ startHint }}</p>
              <div class="room-ready-actions">
                <button
                  class="game-button"
                  :class="{ 'room-primary': !self?.ready }"
                  :disabled="pending || !connected"
                  @click="send({ type: 'ready', ready: !self?.ready })"
                >
                  <Check :size="16" />{{ self?.ready ? '取消准备' : '我准备好了' }}</button
                ><button
                  v-if="host"
                  class="game-button room-primary"
                  :disabled="!canStart || pending || !connected"
                  aria-describedby="room-start-hint"
                  @click="send({ type: 'start' })"
                >
                  <Play :size="16" />{{ room.phase === 'finished' ? '再来一局' : '开始对局' }}
                </button>
              </div>
            </template>
            <div v-if="room" class="room-chat">
              <CollapsePanel id="room-chat-panel" :open="chatOpen">
                <div class="room-chat-content">
                  <h3>房间聊天</h3>
                  <div
                    ref="chatLog"
                    class="room-chat-log"
                    role="log"
                    aria-label="房间聊天"
                    aria-live="polite"
                    @scroll="onScroll"
                  >
                    <p v-if="!room.chat.length" class="room-help">和朋友打个招呼吧。</p>
                    <p v-for="message in room.chat" :key="message.id">
                      <strong>{{ message.name }}</strong
                      ><span>{{ message.text }}</span>
                    </p>
                  </div>
                  <button
                    v-if="unreadCount && !atBottom"
                    class="game-button room-chat-latest"
                    @click="showLatest"
                  >
                    查看 {{ unreadCount }} 条新消息
                  </button>
                  <form class="room-chat-form" @submit.prevent="postChat">
                    <label class="sr-only" for="room-chat-message">聊天消息</label>
                    <input
                      id="room-chat-message"
                      v-model="chatText"
                      maxlength="200"
                      placeholder="说点什么…"
                      :disabled="!connected"
                    />
                    <button
                      class="game-button"
                      :disabled="!connected || !chatText.trim()"
                      aria-label="发送消息"
                    >
                      <Send :size="16" />
                    </button>
                  </form>
                  <p class="room-help">房间解散后，聊天与对局会一并清空。</p>
                </div>
              </CollapsePanel>
            </div>
            <div v-if="room" class="room-events">
              <button
                class="game-button"
                :aria-expanded="eventsOpen"
                aria-controls="room-events-panel"
                @click="eventsOpen = !eventsOpen"
              >
                <History :size="16" />最近事件
              </button>
              <CollapsePanel id="room-events-panel" :open="eventsOpen">
                <ol class="room-event-log" aria-label="最近房间事件">
                  <li v-if="!events.length" class="room-help">重要对局消息会保留在这里。</li>
                  <li
                    v-for="event in [...events].reverse()"
                    :key="event.id"
                    :data-tone="event.tone"
                  >
                    <time :datetime="new Date(event.at).toISOString()">{{
                      eventTime(event.at)
                    }}</time
                    ><span>{{ event.text }}</span>
                  </li>
                </ol>
              </CollapsePanel>
            </div>
          </aside>
        </div>
      </template>
    </section>
  </div>
</template>
