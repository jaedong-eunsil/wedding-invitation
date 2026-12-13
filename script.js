
(() => {
  const cfg = window.WEDDING_CONFIG || {};

  const configured = Boolean(
    cfg.SUPABASE_URL &&
    cfg.SUPABASE_ANON_KEY &&
    window.supabase
  );

  const db = configured
    ? window.supabase.createClient(
        cfg.SUPABASE_URL,
        cfg.SUPABASE_ANON_KEY
      )
    : null;

  const $ = (selector) => document.querySelector(selector);

  // =====================================
  // 방명록 디자인
  // =====================================

  const guestbookStyle = document.createElement("style");

  guestbookStyle.textContent = `
    .guestbook-list {
      width: var(--content-width);
      margin: 28px auto 0;
      text-align: left;
    }

    .guestbook-entry {
      display: grid;
      grid-template-columns: 55px minmax(0, 1fr) 80px;
      align-items: center;
      gap: 0;
      padding: 15px 0;
      border-bottom: 1px solid rgba(90, 78, 61, 0.18);
      width: 100%;
      min-width: 0;
    }

    .guestbook-entry strong,
    .guestbook-entry p,
    .guestbook-entry time {
      margin: 0;
      min-width: 0;
    }

    .guestbook-entry strong,
    .guestbook-entry p {
      font-size: 14px;
    }

    .guestbook-entry strong {
      font-weight: 700;
      text-align: left;
      white-space: nowrap;
    }

    .guestbook-entry p {
      text-align: left;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      line-height: 1.6;
    }

    .guestbook-entry time {
      text-align: right;
      white-space: nowrap;
      font-size: 12px;
      color: #81796e;
    }

    .guestbook-pagination {
      display: flex;
      justify-content: center;
      align-items: center;
      gap: 5px;
      width: var(--content-width);
      margin: 44px auto 0;
      flex-wrap: wrap;
    }

    .guestbook-pagination button {
      min-width: 25px;
      min-height: 25px;
      padding: 3px 6px;
      border: 1px solid rgba(90, 78, 61, 0.35);
      background: transparent;
      color: inherit;
      font-family: inherit;
      font-size: 12px;
      line-height: 1;
      cursor: pointer;
    }

    .guestbook-pagination button[aria-current="page"] {
      background: #a99d89;
      color: #fff;
      border-color: #a99d89;
    }

    .guestbook-pagination span {
      font-size: 12px;
      color: #81796e;
      padding: 0 2px;
    }

    @media (max-width: 480px) {
      .guestbook-entry {
        grid-template-columns: 55px minmax(0, 1fr) 80px;
        gap: 0;
        padding: 15px 0;
      }
    }
  `;

  document.head.append(guestbookStyle);

  // =====================================
  // 계좌번호 목록 열기 / 닫기
  // =====================================

  const accountToggle = $(".account-toggle");
  const accountList = $(".account-list");

  if (accountToggle && accountList) {
    accountToggle.addEventListener("click", () => {
      const isOpen = !accountList.hidden;

      accountList.hidden = isOpen;
      accountToggle.setAttribute("aria-expanded", String(!isOpen));
      accountToggle.textContent = isOpen
        ? "계좌번호 확인하기"
        : "계좌번호 닫기";
    });
  }

  // =====================================
  // 계좌번호 복사
  // =====================================

  document.querySelectorAll("[data-copy]").forEach((button) => {
    button.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(
          button.getAttribute("data-copy") || ""
        );

        const original = button.textContent;
        button.textContent = "복사됨";

        setTimeout(() => {
          button.textContent = original;
        }, 1200);
      } catch (error) {
        alert("복사하지 못했습니다. 직접 복사해 주세요.");
      }
    });
  });

  // =====================================
  // 방명록 열기 / 닫기
  // =====================================

  const guestbookToggle = $(".guestbook-open");
  const guestbookForm = $("#guestbook-form");

  if (guestbookToggle && guestbookForm) {
    guestbookToggle.addEventListener("click", () => {
      guestbookForm.hidden = !guestbookForm.hidden;
    });
  }

  // =====================================
  // 방명록 입력 문구 변경
  // =====================================

  if (guestbookForm) {
    const nameLabel = guestbookForm
      .querySelector('input[name="name"]')
      ?.closest("label");

    const nameInput = guestbookForm.querySelector(
      'input[name="name"]'
    );

    if (nameLabel && nameInput) {
      const firstText = Array.from(nameLabel.childNodes).find(
        (node) =>
          node.nodeType === Node.TEXT_NODE &&
          node.textContent.trim()
      );

      if (firstText) {
        firstText.textContent = "성함";
      }

      nameInput.placeholder = "성함을 입력해 주세요";
      nameInput.setAttribute("aria-label", "성함");
    }
  }

  // =====================================
  // 방명록 페이지 설정
  // =====================================

  const guestbookList = $("#guestbook-list");
  const pageSize = 5;

  let guestbookEntries = [];
  let guestbookPage = 1;

  let pagination = null;

  if (guestbookList) {
    pagination = document.createElement("nav");
    pagination.className = "guestbook-pagination";
    pagination.setAttribute("aria-label", "방명록 페이지");
    pagination.hidden = true;

    guestbookList.insertAdjacentElement(
      "afterend",
      pagination
    );
  }

  // =====================================
  // 날짜 표시
  // =====================================

  function formatDate(value) {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "";

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}.${month}.${day}`;
  }

  // =====================================
  // 방명록 목록 표시
  // =====================================

  function renderGuestbook() {
    if (!guestbookList) return;

    guestbookList.replaceChildren();

    if (!guestbookEntries.length) {
      const empty = document.createElement("p");
      empty.className = "empty";
      empty.textContent = "첫 번째 축하 메시지를 남겨주세요.";

      guestbookList.append(empty);

      if (pagination) pagination.hidden = true;

      return;
    }

    const start = (guestbookPage - 1) * pageSize;

    const pageEntries = guestbookEntries.slice(
      start,
      start + pageSize
    );

    pageEntries.forEach((entry) => {
      const article = document.createElement("article");
      article.className = "guestbook-entry";

      const name = document.createElement("strong");
      name.textContent = entry.name;

      const message = document.createElement("p");
      message.textContent = entry.message;
      message.title = entry.message;

      const date = document.createElement("time");
      date.dateTime = entry.created_at;
      date.textContent = formatDate(entry.created_at);

      article.append(name, message, date);
      guestbookList.append(article);
    });

    renderPagination();
  }

  // =====================================
  // 숫자 페이지 이동
  // =====================================

  function renderPagination() {
    if (!pagination) return;

    const totalPages = Math.ceil(
      guestbookEntries.length / pageSize
    );

    pagination.replaceChildren();

    if (totalPages <= 1) {
      pagination.hidden = true;
      return;
    }

    pagination.hidden = false;

    const startPage = Math.max(1, guestbookPage - 2);
    const endPage = Math.min(totalPages, guestbookPage + 2);

    function createPageButton(page) {
      const button = document.createElement("button");

      button.type = "button";
      button.textContent = String(page);

      if (page === guestbookPage) {
        button.setAttribute("aria-current", "page");
      }

      button.addEventListener("click", () => {
        guestbookPage = page;
        renderGuestbook();
      });

      pagination.append(button);
    }

    function addEllipsis() {
      const span = document.createElement("span");
      span.textContent = "…";
      pagination.append(span);
    }

    if (startPage > 1) {
      createPageButton(1);

      if (startPage > 2) {
        addEllipsis();
      }
    }

    for (let page = startPage; page <= endPage; page++) {
      createPageButton(page);
    }

    if (endPage < totalPages) {
      if (endPage < totalPages - 1) {
        addEllipsis();
      }

      createPageButton(totalPages);
    }
  }

  // =====================================
  // Supabase 방명록 불러오기
  // =====================================

  async function loadGuestbook() {
    if (!guestbookList) return;

    if (!db) {
      guestbookList.textContent =
        "데이터베이스 설정을 확인해 주세요.";
      return;
    }

    guestbookList.textContent = "방명록을 불러오는 중입니다.";

    const { data, error } = await db
      .from("guestbook")
      .select("id, name, message, created_at")
      .order("created_at", { ascending: false });

    if (error) {
      console.error(error);
      guestbookList.textContent =
        "방명록을 불러오지 못했습니다.";

      if (pagination) pagination.hidden = true;

      return;
    }

    guestbookEntries = data || [];
    guestbookPage = 1;

    renderGuestbook();
  }

  // =====================================
  // 방명록 작성 및 저장
  // =====================================

  if (guestbookForm) {
    guestbookForm.addEventListener("submit", async (event) => {
      event.preventDefault();

      if (!db) {
        alert("데이터베이스 설정을 확인해 주세요.");
        return;
      }

      const formData = new FormData(guestbookForm);
      const name = String(formData.get("name") || "").trim();
      const message = String(formData.get("message") || "").trim();

      if (!name || !message) {
        alert("성함과 축하 메시지를 입력해 주세요.");
        return;
      }

      const button = guestbookForm.querySelector('[type="submit"]');
      if (button) button.disabled = true;

      const { error } = await db
        .from("guestbook")
        .insert({ name, message });

      if (button) button.disabled = false;

      if (error) {
        console.error(error);
        alert("방명록을 등록하지 못했습니다.");
        return;
      }

      guestbookForm.reset();
      await loadGuestbook();

      alert("방명록이 등록되었습니다.");
    });
  }

  // =====================================
  // 참석 여부 회신
  // =====================================

  const rsvpForm = $("#rsvp-form");

  if (rsvpForm) {
    rsvpForm.addEventListener("submit", async (event) => {
      event.preventDefault();

      if (!db) {
        alert("데이터베이스 설정을 확인해 주세요.");
        return;
      }

      const formData = new FormData(rsvpForm);
      const name = String(formData.get("name") || "").trim();
      const attendance = String(formData.get("attendance") || "");

      if (!name || !["참석", "불참"].includes(attendance)) {
        alert("성함과 참석 여부를 입력해 주세요.");
        return;
      }

      const button = rsvpForm.querySelector('[type="submit"]');
      if (button) button.disabled = true;

      const { error } = await db
        .from("rsvps")
        .insert({ name, attendance });

      if (button) button.disabled = false;

      if (error) {
        console.error(error);
        alert("회신을 보내지 못했습니다. 잠시 후 다시 시도해 주세요.");
        return;
      }

      rsvpForm.reset();
      alert("참석 여부가 전달되었습니다.");
    });
  }

  // =====================================
  // 카카오 공유 버튼
  // =====================================

  const shareButton = $("#share-button");

  if (shareButton && window.Kakao && cfg.KAKAO_JS_KEY) {
    if (!window.Kakao.isInitialized()) {
      window.Kakao.init(cfg.KAKAO_JS_KEY);
    }

    shareButton.addEventListener("click", () => {
      window.Kakao.Share.sendDefault({
        objectType: "feed",
        content: {
          title: "이재동 · 황은실 전통혼례",
          description: "2027년 3월 7일 일요일 오후 1시, 경주 황룡원",
          imageUrl: window.location.origin + window.location.pathname,
          link: {
            mobileWebUrl: window.location.href,
            webUrl: window.location.href
          }
        },
        buttons: [{
          title: "청첩장 보기",
          link: {
            mobileWebUrl: window.location.href,
            webUrl: window.location.href
          }
        }]
      });
    });
  }
  // 배경음악 자동 재생 및 플레이어 제어
  const weddingMusic = document.getElementById("wedding-music");
  const musicToggle = document.getElementById("music-toggle");
  const musicIcon = document.querySelector(".music-play-icon");
  const musicProgress = document.getElementById("music-progress");
  const musicCurrentTime = document.getElementById("music-current-time");

  if (weddingMusic && musicToggle) {

    function formatMusicTime(seconds) {
      if (!Number.isFinite(seconds)) return "0:00";
      const minutes = Math.floor(seconds / 60);
      const secs = Math.floor(seconds % 60);
      return `${minutes}:${String(secs).padStart(2, "0")}`;
    }

    function updateMusicButton(isPlaying) {
      musicIcon.textContent = isPlaying ? "Ⅱ" : "▶";
      musicToggle.setAttribute(
        "aria-label",
        isPlaying ? "음악 일시정지" : "음악 재생"
      );
      musicToggle.setAttribute("aria-pressed", String(isPlaying));
    }

    musicToggle.addEventListener("click", async () => {
      if (weddingMusic.paused) {
        try {
          await weddingMusic.play();
        } catch (error) {
          updateMusicButton(false);
        }
      } else {
        weddingMusic.pause();
      }
    });


    weddingMusic.addEventListener("timeupdate", () => {
      musicCurrentTime.textContent = formatMusicTime(weddingMusic.currentTime);

      if (Number.isFinite(weddingMusic.duration)) {
        musicProgress.value =
          (weddingMusic.currentTime / weddingMusic.duration) * 100;
      }
    });

    musicProgress.addEventListener("input", () => {
      if (Number.isFinite(weddingMusic.duration)) {
        weddingMusic.currentTime =
          (musicProgress.value / 100) * weddingMusic.duration;
      }
    });

    weddingMusic.addEventListener("play", () => updateMusicButton(true));
    weddingMusic.addEventListener("pause", () => updateMusicButton(false));
    weddingMusic.addEventListener("ended", () => {
      updateMusicButton(false);
      musicProgress.value = 0;
      musicCurrentTime.textContent = "0:00";
    });

    // 페이지 진입 시 자동 재생 시도
    weddingMusic.play().catch(() => {
      updateMusicButton(false);
    });
  }

  // =====================================
  // 좋아요 기능
  // =====================================

  const likeButton = document.getElementById("like-button");
  const likeCount = document.getElementById("like-count");
  const likeHeart = document.getElementById("like-heart");

  if (likeButton && likeCount && likeHeart) {
    const deviceKey = "wedding_like_device_id";
    let deviceId = localStorage.getItem(deviceKey);

    if (!deviceId) {
      deviceId = crypto.randomUUID();
      localStorage.setItem(deviceKey, deviceId);
    }

    async function loadLikes() {
      if (!db) return;

      const { count, error } = await db
        .from("wedding_likes")
        .select("*", { count: "exact", head: true });

      if (error) {
        console.error("좋아요 조회 오류:", error);
        return;
      }

      likeCount.textContent = String(count ?? 0);

      const { data } = await db
        .from("wedding_likes")
        .select("device_id")
        .eq("device_id", deviceId)
        .maybeSingle();

      const alreadyLiked = Boolean(data);

      likeButton.setAttribute("aria-pressed", String(alreadyLiked));
      likeHeart.textContent = alreadyLiked ? "♥" : "♡";
    }

    likeButton.addEventListener("click", async () => {
      if (!db) {
        alert("데이터베이스 설정을 확인해 주세요.");
        return;
      }

      likeButton.disabled = true;

      const { error } = await db
        .from("wedding_likes")
        .insert({ device_id: deviceId });

      if (error && error.code !== "23505") {
        console.error("좋아요 등록 오류:", error);
        alert("좋아요를 등록하지 못했습니다.");
      }

      await loadLikes();
      likeButton.disabled = false;
    });

    loadLikes();
  }

  // =====================================
  // 캘린더 저장 기능
  // =====================================

    // =====================================
  // 캘린더 저장 기능
  // =====================================

  const calendarButton = document.getElementById("calendar-save");

  if (calendarButton) {
    calendarButton.addEventListener("click", () => {

      // 갤럭시: 구글 캘린더 일정 등록 화면 열기
      if (/Android/i.test(navigator.userAgent)) {
        const params = new URLSearchParams({
          action: "TEMPLATE",
          text: "이재동 · 황은실 전통혼례",
          dates: "20270307T040000Z/20270307T060000Z",
          details: "이재동과 황은실의 전통혼례에 초대합니다.",
          location: "경주 황룡원, 경상북도 경주시 엑스포로 40",
          ctz: "Asia/Seoul"
        });

    window.location.href =
  "intent://calendar.google.com/calendar/render?" +
  params.toString() +
  "#Intent;scheme=https;package=com.google.android.calendar;end";

        return;
      }

      // 아이폰: 기존 캘린더 연동 방식 유지
      const ics = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//Wedding Invitation//KO",
        "CALSCALE:GREGORIAN",
        "BEGIN:VEVENT",
        "UID:wedding-20270307@jaedong-eunsil.github.io",
        "DTSTAMP:20261213T000000Z",
        "DTSTART;TZID=Asia/Seoul:20270307T130000",
        "DTEND;TZID=Asia/Seoul:20270307T150000",
        "SUMMARY:이재동 · 황은실 전통혼례",
        "LOCATION:경주 황룡원\\, 경상북도 경주시 엑스포로 40",
        "DESCRIPTION:이재동과 황은실의 전통혼례에 초대합니다.",
        "BEGIN:VALARM",
        "TRIGGER:-P1D",
        "ACTION:DISPLAY",
        "DESCRIPTION:내일은 이재동 · 황은실의 결혼식입니다.",
        "END:VALARM",
        "END:VEVENT",
        "END:VCALENDAR"
      ].join("\r\n");

      const blob = new Blob([ics], {
        type: "text/calendar;charset=utf-8"
      });

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = url;
      link.download = "이재동-황은실-결혼식.ics";
      document.body.appendChild(link);
      link.click();
      link.remove();

      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
  }
  loadGuestbook();
})();
