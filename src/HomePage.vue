<script setup lang="ts">
import { computed, ref, onMounted, onBeforeUnmount } from 'vue'
import {
  ArrowUpRight,
  ArrowRight,
  MapPin,
  MoonStar,
  Sun,
  Terminal,
  Github,
  MonitorPlay,
  Code2,
  Blocks,
  Copy,
  Check,
  Heart,
  Mountain,
  Sparkles,
} from 'lucide-vue-next'
import { profile, featuredProjects, partners, aiAssistants } from './content'
import ProjectCard from './components/ProjectCard.vue'
import SiteFooter from './components/SiteFooter.vue'
import SiteSticker from './components/SiteSticker.vue'
import { useLanguage } from './composables/useLanguage'

const { language, t } = useLanguage()
const asset = (name: string) => `/images/${name}`
const photoState = ref<'day' | 'loading' | 'night' | 'failed'>('day')
const nightPhoto = ref<HTMLImageElement>()
const nightView = computed(() => photoState.value === 'night')
function switchPhoto() {
  photoState.value = nightView.value || photoState.value === 'loading' ? 'day' : 'loading'
}
function finishNightPhoto(event: Event, state: 'night' | 'failed') {
  if (event.currentTarget === nightPhoto.value && photoState.value === 'loading') {
    photoState.value = state
  }
}

const copyState = ref<'success' | 'error' | null>(null)
const copied = computed(() => copyState.value === 'success')
const copyMessage = computed(() =>
  copyState.value === 'success'
    ? t('服务器地址已复制', 'Server address copied')
    : copyState.value === 'error'
      ? t(`请手动复制：${profile.address}`, `Please copy manually: ${profile.address}`)
      : '',
)
let revealObserver: IntersectionObserver | undefined
let timer: ReturnType<typeof setTimeout> | undefined
async function copyAddress() {
  try {
    await navigator.clipboard.writeText(profile.address)
    copyState.value = 'success'
  } catch {
    copyState.value = 'error'
  }
  clearTimeout(timer)
  timer = setTimeout(() => {
    copyState.value = null
  }, 3500)
}
onMounted(() => {
  if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    revealObserver = new IntersectionObserver(
      (entries) =>
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('visible')
            revealObserver?.unobserve(entry.target)
          }
        }),
      { threshold: 0.08 },
    )
    document.querySelectorAll('.reveal').forEach((el) => {
      el.classList.add('will-reveal')
      revealObserver?.observe(el)
    })
  }
})
onBeforeUnmount(() => {
  revealObserver?.disconnect()
  clearTimeout(timer)
})
</script>

<template>
  <main id="main" :lang="language" class="home-main">
    <section id="home" class="hero">
      <div class="shell hero-layout">
        <div class="hero-top">
          <div class="eyebrow" lang="en">
            <Terminal :size="19" aria-hidden="true" /> Hello, World!
          </div>
          <div class="hero-title">
            <h1>
              {{ t('在代码与方块之间，', 'Between code and blocks,') }}<br /><span>{{
                t('创造一点不一样。', 'create something different.')
              }}</span>
            </h1>
          </div>
          <p class="hero-description">
            <span class="greeting"
              >{{ t('你好，我是', "Hi, I'm") }} <strong>{{ t('a彬彬a', 'zxabinbina') }}</strong
              >{{ t('。', '.') }}</span
            >
            {{
              t('一名开发者，也是方块世界的构筑者。', 'A developer and a builder of block worlds.')
            }}<br class="desktop-break" />{{
              t(
                '做开源工具，和朋友一起建造悠哉世界。',
                ' I make open-source tools and build Youzai World with friends.',
              )
            }}
          </p>
          <div class="hero-buttons">
            <a class="button primary button-glow" href="/project">
              {{ t('看看我的作品', 'Explore my work') }}
              <ArrowRight :size="18" aria-hidden="true" />
            </a>
            <a class="button secondary" href="#world">
              <Blocks :size="18" aria-hidden="true" />
              {{ t('来悠哉世界坐坐', 'Visit Youzai World') }}
            </a>
          </div>
          <a class="hero-email" :href="`mailto:${profile.email}`">
            {{ t('写封邮件给我', 'Send me an email') }}
            <ArrowUpRight :size="14" aria-hidden="true" />
          </a>
        </div>
        <div class="landscape-wrap">
          <figure class="landscape">
            <div class="landscape-photo">
              <img
                :src="asset('world.webp')"
                :srcset="`${asset('world-small.webp')} 960w, ${asset('world.webp')} 2048w`"
                sizes="(max-width: 600px) 90vw, (max-width: 900px) 530px, (max-width: 1240px) 44vw, 510px"
                :alt="
                  t(
                    '蓝天下，Minecraft 世界中的胡桃和芙宁娜方块雕像',
                    'Minecraft block sculptures of Hu Tao and Furina under a blue sky',
                  )
                "
                :aria-hidden="nightView"
                width="2048"
                height="1086"
                fetchpriority="high"
              />
              <img
                v-if="photoState === 'loading' || nightView"
                v-show="nightView"
                ref="nightPhoto"
                class="landscape-night"
                :src="asset('show_1.webp')"
                :alt="
                  t(
                    '夜色中俯瞰悠哉世界的樱花山和方块雕像',
                    'Cherry grove and block sculptures in Youzai World at night',
                  )
                "
                width="1200"
                height="776"
                @load="finishNightPhoto($event, 'night')"
                @error="finishNightPhoto($event, 'failed')"
              />
            </div>
            <figcaption>
              <a
                href="#world"
                class="photo-location"
                :aria-label="t('了解悠哉世界', 'Discover Youzai World')"
              >
                <MapPin :size="17" aria-hidden="true" />
                {{ t('悠哉世界', 'Youzai World') }}
                <span>{{
                  nightView ? t('樱花山夜景', 'Cherry grove') : t('方块雕像', 'Block sculptures')
                }}</span>
              </a>
              <button type="button" class="photo-switch" @click="switchPhoto">
                <Sun v-if="nightView" :size="16" aria-hidden="true" />
                <MoonStar v-else :size="16" aria-hidden="true" />
                <span aria-live="polite">
                  <template v-if="photoState === 'loading'">{{ t('取消加载', 'Cancel') }}</template>
                  <template v-else-if="photoState === 'failed'">{{
                    t('重试夜景', 'Retry')
                  }}</template>
                  <template v-else>{{
                    nightView ? t('看白天', 'Day view') : t('看夜景', 'Night view')
                  }}</template>
                </span>
              </button>
            </figcaption>
          </figure>
          <SiteSticker mood="welcome" variant="home" class="hero-sticker" loading="eager" />
        </div>
      </div>
    </section>

    <section id="about" class="shell about-section reveal">
      <div class="section-label"><span>01 / ABOUT ME</span><span class="line"></span></div>
      <div class="about-grid">
        <div>
          <div class="profile-line">
            <img
              :src="asset('avatar.png')"
              :alt="t('a彬彬a 的 GitHub 头像', 'GitHub avatar of zxabinbina')"
              width="64"
              height="64"
              loading="lazy"
            />
            <div>
              <h2>{{ t('很高兴，在这里遇见你。', "It's good to meet you here.") }}</h2>
              <span>@{{ profile.handle }}</span>
            </div>
          </div>
          <p class="about-copy">
            {{ t('从一个网页，到一个完整的方块世界。', 'From a web page to an entire block world.')
            }}<br />{{
              t(
                '我喜欢把脑海里的想法，做成真正能用、能玩的东西。',
                'I enjoy turning ideas into things you can use and play.',
              )
            }}
          </p>
          <p class="muted">
            {{
              t(
                '这里收集着我参与开发的项目，也放着我对 Minecraft 的热爱。你可以随意逛逛，看看代码，或者来悠哉世界一起创造。',
                "Here you'll find projects I've worked on and my love for Minecraft. Have a look around, explore the code, or join me in building something in Youzai World.",
              )
            }}
          </p>
          <a class="text-link" :href="profile.github" target="_blank" rel="noopener noreferrer"
            >{{ t('在 GitHub 认识我', 'Find me on GitHub') }}
            <ArrowUpRight :size="16" aria-hidden="true" /><span class="sr-only">{{
              t('（在新标签页打开）', '(opens in a new tab)')
            }}</span></a
          >
        </div>
        <div class="about-aside">
          <a href="#projects">
            <Code2 aria-hidden="true" />
            <p>
              {{ t('把想法写成代码', 'Turn ideas into code')
              }}<small>{{ t('Web · 工具 · 开源', 'Web · Tools · Open source') }}</small>
            </p>
            <ArrowRight :size="18" aria-hidden="true" />
          </a>
          <a href="#world">
            <Mountain aria-hidden="true" />
            <p>
              {{ t('把方块搭成世界', 'Build worlds from blocks')
              }}<small>{{ t('Minecraft · 模组 · 社区', 'Minecraft · Mods · Community') }}</small>
            </p>
            <ArrowRight :size="18" aria-hidden="true" />
          </a>
          <a href="/tool">
            <Sparkles aria-hidden="true" />
            <p>
              {{ t('把日常变得更好', 'Make everyday life better')
              }}<small>{{ t('网页工具 · 随用随开', 'Everyday web tools') }}</small>
            </p>
            <ArrowRight :size="18" aria-hidden="true" />
          </a>
        </div>
      </div>
    </section>

    <section id="projects" class="projects-section">
      <div class="shell">
        <div class="section-label reveal">
          <span>02 / SELECTED PROJECTS</span><span class="line"></span>
        </div>
        <div class="section-heading reveal">
          <div class="sticker-heading">
            <div>
              <h2>{{ t('想法，正在发生。', 'Ideas taking shape.') }}</h2>
              <p>
                {{
                  t(
                    '一些我参与开发的项目，从方块世界延伸到日常生活。',
                    "Projects I've helped build, from block worlds to everyday life.",
                  )
                }}
              </p>
            </div>
            <SiteSticker mood="create" variant="home" />
          </div>
          <a class="text-link" href="/project"
            >{{ t('查看全部项目', 'View all projects') }} <ArrowRight :size="16" aria-hidden="true"
          /></a>
        </div>
        <div class="project-grid">
          <ProjectCard
            v-for="(project, index) in featuredProjects"
            :key="project.id"
            :project="{ ...project, number: String(index + 1).padStart(2, '0') }"
            localized
            class="reveal"
            :style="{ '--reveal-delay': `${(index % 2) * 90}ms` }"
          />
        </div>
      </div>
    </section>

    <section id="world" class="shell world-section">
      <div class="section-label reveal">
        <span>03 / YOUZAI WORLD</span><span class="line"></span
        ><span class="warm-text">{{ t('给热爱留一个地方', 'A place for what you love') }}</span>
      </div>
      <div class="world-heading reveal">
        <img
          :src="asset('logocircle.webp')"
          :alt="t('悠哉世界 Logo', 'Youzai World logo')"
          width="58"
          height="58"
          loading="lazy"
        /><span>MINECRAFT JAVA SERVER</span>
        <h2>
          {{ t('欢迎来到，', 'Welcome to ') }}<span>{{ t('悠哉世界。', 'Youzai World.') }}</span>
        </h2>
        <p>
          {{ t('放慢一点，建造一点。', 'Slow down a little. Build a little.') }}<br />{{
            t(
              '在方块组成的天地里，找到属于自己的小小日常。',
              'Find your own everyday moments in a world made of blocks.',
            )
          }}
        </p>
      </div>
      <div class="world-card reveal">
        <img
          class="world-image"
          :src="asset('show_1.webp')"
          :alt="
            t('悠哉世界 Minecraft 服务器景观', 'A landscape on the Youzai World Minecraft server')
          "
          loading="lazy"
          width="1200"
          height="776"
        />
        <div class="world-overlay"></div>
        <div class="world-card-content">
          <span class="world-badge"><Blocks :size="14" /> Youzai World</span>
          <h3>
            {{ t('一个世界，', 'One world,') }}<br />{{
              t('无数种可能。', 'endless possibilities.')
            }}
          </h3>
          <p>
            {{
              t(
                '探索、建造、冒险，或只是和伙伴一起看一场日落。',
                'Explore, build, go on adventures, or watch the sunset with friends.',
              )
            }}<br />{{
              t(
                '我在这里写代码，也和你一起创造故事。',
                ' I write code here, and we create stories together.',
              )
            }}
          </p>
          <div class="world-actions">
            <a
              class="button white-button button-glow"
              :href="profile.server"
              target="_blank"
              rel="noopener noreferrer"
              >{{ t('探索服务器官网', 'Visit the server website') }}
              <ArrowUpRight :size="17" aria-hidden="true" /><span class="sr-only">{{
                t('（在新标签页打开）', '(opens in a new tab)')
              }}</span></a
            ><button class="address-button" @click="copyAddress">
              <span
                ><small>{{ t('复制服务器地址', 'Copy server address') }}</small
                >{{ profile.address }}</span
              ><Transition name="icon-swap" mode="out-in"
                ><Check v-if="copied" key="check" :size="18" /><Copy v-else key="copy" :size="18"
              /></Transition>
            </button>
          </div>
        </div>
      </div>
      <div class="world-features reveal">
        <div>
          <Mountain :size="22" />
          <h3>{{ t('自由探索', 'Explore freely') }}</h3>
          <p>
            {{
              t(
                '采集、建造与冒险，享受生存的乐趣。',
                'Gather, build and adventure. Enjoy survival at your own pace.',
              )
            }}
          </p>
        </div>
        <div>
          <Blocks :size="22" />
          <h3>{{ t('用心开发', 'Built with care') }}</h3>
          <p>
            {{
              t(
                '自研核心模组，打磨属于悠哉的体验。',
                'Our own core mod, crafted for the Youzai World experience.',
              )
            }}
          </p>
        </div>
        <div>
          <Heart :size="22" />
          <h3>{{ t('纯粹热爱', 'For the love of it') }}</h3>
          <p>
            {{
              t(
                '公益运营，没有 VIP 特权，一起悠哉。',
                'Community-run, with no VIP perks. Everyone belongs here.',
              )
            }}
          </p>
        </div>
      </div>
      <a
        class="world-guide text-link"
        :href="`${profile.server}/tutorials/quick_play_guide`"
        target="_blank"
        rel="noopener noreferrer"
        >{{ t('第一次来？看看快速游玩指南', 'New here? Read the quick-start guide') }}
        <ArrowUpRight :size="16" aria-hidden="true" /><span class="sr-only">{{
          t('（在新标签页打开）', '(opens in a new tab)')
        }}</span></a
      >
    </section>

    <section id="company" class="company-section" aria-labelledby="company-title">
      <div class="shell">
        <div class="section-label reveal">
          <span>04 / FRIENDS &amp; AI</span><span class="line"></span>
        </div>
        <div class="section-heading reveal">
          <div>
            <h2 id="company-title">{{ t('伙伴与 AI 助手', 'Friends & AI assistants') }}</h2>
            <p>
              {{
                t(
                  '和伙伴交换灵感，也和 AI 一起琢磨，把想法慢慢做出来。',
                  'Sharing inspiration with friends and thinking things through with AI, one idea at a time.',
                )
              }}
            </p>
          </div>
        </div>
        <ul class="company-grid">
          <li v-for="partner in partners" :key="partner.id" class="friend-entry reveal">
            <a
              class="companion-card"
              :href="partner.url"
              target="_blank"
              rel="noopener noreferrer"
              :aria-label="
                t(
                  `${partner.name} 的个人主页（在新标签页打开）`,
                  `${partner.name}'s homepage (opens in a new tab)`,
                )
              "
              :aria-describedby="`partner-${partner.id}-description`"
            >
              <span class="company-kicker">{{ t('伙伴', 'Friend') }}</span>
              <div class="companion-profile">
                <img
                  class="companion-avatar"
                  :src="asset(partner.image)"
                  :alt="t(`${partner.name} 的头像`, `Avatar of ${partner.name}`)"
                  width="48"
                  height="48"
                  loading="lazy"
                />
                <div>
                  <h3>{{ partner.name }}</h3>
                  <span class="companion-domain">{{ partner.domain }}</span>
                </div>
              </div>
              <p :id="`partner-${partner.id}-description`">
                {{ t(partner.description, partner.englishDescription) }}
              </p>
              <span class="companion-link"
                >{{ t('去主页坐坐', 'Visit their homepage')
                }}<ArrowUpRight :size="18" aria-hidden="true"
              /></span>
            </a>
          </li>
          <li
            v-for="(assistant, index) in aiAssistants"
            :key="assistant.id"
            class="reveal"
            :style="{ '--reveal-delay': `${(index % 2) * 90}ms` }"
          >
            <a
              class="companion-card assistant-card"
              :href="assistant.url"
              target="_blank"
              rel="noopener noreferrer"
              :aria-label="
                t(
                  `${assistant.name} 官方入口（在新标签页打开）`,
                  `${assistant.name} official website (opens in a new tab)`,
                )
              "
              :aria-describedby="`assistant-${assistant.id}-description`"
            >
              <span class="assistant-icon" aria-hidden="true">
                <img :src="asset(assistant.image)" alt="" width="32" height="32" loading="lazy" />
              </span>
              <div>
                <h3>{{ assistant.name }}</h3>
                <p :id="`assistant-${assistant.id}-description`">
                  {{ t(assistant.description, assistant.englishDescription) }}
                </p>
              </div>
              <ArrowUpRight :size="18" aria-hidden="true" />
            </a>
          </li>
        </ul>
      </div>
    </section>

    <section id="contact" class="contact-section">
      <div class="shell reveal">
        <SiteSticker mood="love" variant="home" class="contact-sticker" />
        <span class="overline">LET'S MAKE SOMETHING GOOD.</span>
        <h2>
          {{ t('有趣的想法，', 'Something good starts') }}<br />{{
            t('从一句「你好」开始。', 'with a simple hello.')
          }}
        </h2>
        <p>
          {{
            t(
              '聊聊项目、交换想法，或只是打个招呼。',
              'Talk projects, share ideas, or just say hi.',
            )
          }}<br />{{ t('很期待听到你的声音。', "I'd love to hear from you.") }}
        </p>
        <a class="email-link" :href="`mailto:${profile.email}`">{{ profile.email }}</a>
        <div class="contact-links">
          <a :href="profile.github" target="_blank" rel="noopener noreferrer"
            ><Github :size="19" aria-hidden="true" /> GitHub
            <ArrowUpRight :size="14" aria-hidden="true" /><span class="sr-only">{{
              t('（在新标签页打开）', '(opens in a new tab)')
            }}</span></a
          ><a :href="profile.bilibili" target="_blank" rel="noopener noreferrer"
            ><MonitorPlay :size="19" aria-hidden="true" /> Bilibili
            <ArrowUpRight :size="14" aria-hidden="true" /><span class="sr-only">{{
              t('（在新标签页打开）', '(opens in a new tab)')
            }}</span></a
          >
        </div>
      </div>
      <div class="contact-watermark" aria-hidden="true">keep creating.</div>
    </section>
  </main>

  <SiteFooter />
  <Transition name="toast"
    ><div v-if="copyMessage" role="status" class="toast-message">
      <Check :size="17" />{{ copyMessage }}
    </div></Transition
  >
</template>
