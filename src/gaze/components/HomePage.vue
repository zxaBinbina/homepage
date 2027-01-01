<script setup lang="ts">
import { MoveRight, ShieldCheck } from 'lucide-vue-next'
import CodeBlock from './CodeBlock.vue'
import ScanDemo from './ScanDemo.vue'
import { gazeRepoUrl } from '../catalog'

const features = [
  {
    no: '01 / QUICK SETUP',
    title: '快速上手',
    details: '安装 Gaze、启动守护进程、录入人脸，并在终端里先试一次认证。',
    link: '/projects/gaze/guide/getting-started',
    linkText: '开始设置',
  },
  {
    no: '02 / DESKTOP LOGIN',
    title: '桌面登录',
    details:
      '为 GNOME、KDE Plasma 或 Hyprland 的 hyprlock 设置面部解锁，也可以搭配 SDDM 等基于 PAM 的登录管理器。',
    link: '/projects/gaze/guide/gnome',
    linkText: '配置桌面认证',
  },
  {
    no: '03 / PAM',
    title: 'PAM 集成',
    details: '在 sudo 和其他通过 PAM 认证的程序里，使用你的脸。',
    link: '/projects/gaze/guide/pam',
    linkText: '阅读 PAM 指南',
  },
  {
    no: '04 / CLI & GUI',
    title: 'CLI 与 GUI 工具',
    details: '在终端或 GTK 应用里增删人脸、测试识别、修改设置。',
    link: '/projects/gaze/guide/cli',
    linkText: '查看 CLI',
  },
  {
    no: '05 / LOCAL-FIRST',
    title: '本地优先',
    details:
      '面部模板留在你的机器上：守护进程在本地完成识别，通过 DBus 与 CLI、GUI 和 PAM 模块通信。',
    link: '/projects/gaze/guide/how-it-works',
    linkText: '工作原理',
  },
  {
    no: '06 / TROUBLESHOOTING',
    title: '故障排查',
    details: '解决摄像头选择、守护进程启动、DBus 权限、PAM 锁定与模型问题。',
    link: '/projects/gaze/guide/troubleshooting',
    linkText: '排查问题',
  },
]

const pipeline = [
  '摄像头',
  'SCRFD 人脸检测',
  '对齐',
  'ArcFace 特征向量',
  '比对',
  'MiniFASNet-V2 活体检测',
]

const forks = [
  {
    no: '01 / 中文提示',
    title: '界面与命令行中文化',
    details: 'GTK、KDE 与 GNOME 设置，以及 CLI 帮助、配置向导和诊断全面中文化，保留原有排版。',
  },
  {
    no: '02 / KRDP 免打扰',
    title: '远程桌面不误触',
    details: 'KDE 远程桌面（KRDP）连接建立时跳过本机人脸扫描，远程会话不再触发认证弹窗。',
  },
  {
    no: '03 / 画面冻结修复',
    title: 'KRDP 6.7.5 修复',
    details:
      '源码保留 Fedora 44 / KRDP 6.7.5 的画面冻结修复，供单独构建；标准发行包不包含这份私有修复库。',
  },
  {
    no: '04 / 按需安装',
    title: '按架构下载，组件自选',
    details:
      '按 Ubuntu、Fedora、openSUSE、Arch 整理下载包，保留主程序、图形界面与各桌面集成，按当前环境选择安装。',
  },
]
</script>

<template>
  <main id="main" class="gaze-page">
    <section class="gaze-hero shell">
      <div class="gaze-hero-copy">
        <p class="gaze-eyebrow">OPEN SOURCE / LINUX FACIAL AUTHENTICATION</p>
        <h1>刷个脸，<br />解锁 <span>Linux。</span></h1>
        <p class="gaze-lead">
          Gaze 把面部识别认证带到 Linux：设备端本地识别、PAM 集成，<br />覆盖登录、锁屏、sudo
          与桌面管理。
        </p>
        <div class="gaze-actions">
          <a class="gaze-button primary button-glow" href="/projects/gaze/guide/getting-started"
            >快速开始 <MoveRight :size="16" /></a
          ><a class="gaze-button" href="/projects/gaze/guide/installation">安装指南</a
          ><a class="gaze-button" :href="gazeRepoUrl" target="_blank" rel="noopener noreferrer"
            >GitHub ↗</a
          >
        </div>
        <p class="gaze-caption">中文版支持 Ubuntu / Linux Mint / Fedora / openSUSE / Arch</p>
      </div>
      <ScanDemo class="gaze-hero-demo" />
    </section>
    <section id="install" class="gaze-section shell gaze-reveal">
      <div class="gaze-note gaze-release-note">
        <b>v0.7.0-zh.4 · 支持 APT 和 DNF 更新</b>
        <p>已手动安装中文版的用户也可以添加软件源，以后随系统更新已安装的组件。</p>
        <a
          class="gaze-text-link"
          href="https://github.com/zxaBinbina/gaze-zh/releases/latest"
          target="_blank"
          rel="noopener noreferrer"
          >手动下载最新版 ↗</a
        >
      </div>
      <p class="gaze-eyebrow">INSTALL / 安装</p>
      <h2>安装 Gaze 中文版</h2>
      <CodeBlock
        code="curl -fsS https://zxabinbina.top/projects/gaze/setup.sh -o gaze-zh-setup.sh &amp;&amp; sh ./gaze-zh-setup.sh"
        language="bash"
        label="添加软件源 · APT / DNF"
        copy-label="复制添加软件源命令"
      />
      <p class="gaze-caption">
        适用于 Ubuntu 24.04、Linux Mint 22 和 Fedora
        44/45。脚本只添加软件源和签名公钥，不安装软件或修改 PAM。
        <a
          class="gaze-text-link"
          href="/projects/gaze/guide/installation#添加软件源"
          style="margin-top: 0"
          >查看安装与更新命令 →</a
        >
      </p>
      <CodeBlock
        code="curl -fsSL https://zxabinbina.top/projects/gaze/install.sh | sh"
        language="bash"
        label="一键安装 · 自选组件"
        copy-label="复制一键安装命令"
      />
      <p class="gaze-caption">
        也可以直接从菜单选择命令行、图形界面和桌面集成，无需先添加软件源。此方式还支持 openSUSE
        Tumbleweed。Arch Linux 请手动下载。
        <a class="gaze-text-link" href="/projects/gaze/guide/installation" style="margin-top: 0"
          >安装指南 →</a
        >
      </p>
    </section>
    <section class="gaze-section shell gaze-reveal" id="features">
      <p class="gaze-eyebrow">01 / FEATURES</p>
      <h2>它能做什么</h2>
      <div class="gaze-grid">
        <a
          v-for="feature in features"
          :key="feature.no"
          :href="feature.link"
          class="gaze-card gaze-reveal"
          ><article>
            <span class="gaze-card-icon">{{ feature.no }}</span>
            <h3>{{ feature.title }}</h3>
            <p>{{ feature.details }}</p>
            <span class="gaze-card-link">{{ feature.linkText }} →</span>
          </article></a
        >
      </div>
    </section>
    <section class="gaze-section shell gaze-split gaze-reveal">
      <div>
        <p class="gaze-eyebrow">02 / SECURITY</p>
        <h2>安全与<span>活体检测。</span></h2>
        <p class="gaze-lead">
          Gaze 在本地进行活体检测，并支持红外（IR）摄像头，帮助抵御照片与视频欺骗。
        </p>
        <div class="gaze-note">
          <ShieldCheck :size="17" style="vertical-align: -3px" />
          <b>高安全环境的建议</b>
          <p>在涉密或高安全环境中使用 Gaze 时，请保留原有的系统认证方式作为回退。</p>
        </div>
      </div>
      <div>
        <p class="gaze-eyebrow">HOW IT WORKS</p>
        <h2>识别链路</h2>
        <div class="gaze-pipeline">
          <template v-for="(item, index) in pipeline" :key="item">
            <span>{{ item }}</span
            ><MoveRight v-if="index < pipeline.length - 1" :size="14" />
          </template>
        </div>
        <p class="gaze-caption">一切发生在本机：面部数据不会被发送到任何地方。</p>
      </div>
    </section>
    <section class="gaze-section shell gaze-reveal" id="fork">
      <p class="gaze-eyebrow">03 / 中文分支</p>
      <h2>这个中文版本，<span>多做了一点。</span></h2>
      <p class="gaze-lead">
        本站对应的源码分支在官方 Gaze 的基础上，为中文用户修了几件日常的小事。
      </p>
      <div class="gaze-fork-grid">
        <article v-for="item in forks" :key="item.no" class="gaze-card gaze-reveal">
          <span class="gaze-card-icon">{{ item.no }}</span>
          <h3>{{ item.title }}</h3>
          <p>{{ item.details }}</p>
        </article>
      </div>
      <a class="gaze-text-link" :href="gazeRepoUrl" target="_blank" rel="noopener noreferrer"
        >查看分支仓库与修复说明 ↗</a
      >
    </section>
    <section class="gaze-section shell gaze-reveal">
      <div class="gaze-deploy-card">
        <div>
          <p class="gaze-eyebrow">04 / GET STARTED</p>
          <h2>从快速开始，<br />十分钟跑起来。</h2>
          <p>
            安装、录入人脸、测试认证，再按桌面环境配置锁屏与 sudo。<br />
            全部 21 篇中文指南，从第一条命令到故障排查。
          </p>
        </div>
        <a class="gaze-button primary button-glow" href="/projects/gaze/guide/getting-started"
          >阅读快速开始 →</a
        >
      </div>
    </section>
  </main>
</template>
