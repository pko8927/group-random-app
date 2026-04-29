import { useEffect, useMemo, useRef, useState } from "react";

const STORAGE_KEY = "group-random-app-settings";

const defaultMemberNames = [
  "김민수",
  "이서연",
  "박지훈",
  "최유진",
  "정하늘",
  "한지우",
];

function createMembersFromNames(names) {
  return names.map((name, index) => ({
    id: index + 1,
    name,
    assigned: false,
    group: null,
    isLeader: false,
  }));
}

function createGroupSettings(groupCount, capacities) {
  return Array.from({ length: groupCount }, (_, index) => ({
    groupNumber: index + 1,
    capacity: capacities[index],
  }));
}

function getDefaultAppData() {
  return {
    memberNames: defaultMemberNames,
    groupSettings: createGroupSettings(3, [2, 2, 2]),
    leaderEnabled: true,
  };
}

function loadAppData() {
  const saved = localStorage.getItem(STORAGE_KEY);

  if (!saved) {
    return getDefaultAppData();
  }

  try {
    const parsed = JSON.parse(saved);

    return {
      memberNames:
        Array.isArray(parsed.memberNames) && parsed.memberNames.length > 0
          ? parsed.memberNames
          : defaultMemberNames,
      groupSettings:
        Array.isArray(parsed.groupSettings) && parsed.groupSettings.length > 0
          ? parsed.groupSettings
          : createGroupSettings(3, [2, 2, 2]),
      leaderEnabled:
        typeof parsed.leaderEnabled === "boolean" ? parsed.leaderEnabled : true,
    };
  } catch {
    return getDefaultAppData();
  }
}

function parseNamesFromText(text) {
  return text
    .split("\n")
    .map((name) => name.trim())
    .filter((name) => name !== "");
}

function stagger(delay, outDelay = delay) {
  return {
    "--delay": `${delay}ms`,
    "--out-delay": `${outDelay}ms`,
  };
}

function ArrowIcon({ direction = "up" }) {
  const rotation = direction === "up" ? "180deg" : "0deg";

  return (
    <svg
      width="34"
      height="34"
      viewBox="0 0 24 24"
      fill="none"
      style={{ transform: `rotate(${rotation})`, display: "block" }}
      aria-hidden="true"
    >
      <path
        d="M6 9L12 15L18 9"
        stroke="white"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function App() {
  const savedData = useMemo(() => loadAppData(), []);

  const [screen, setScreen] = useState("home");
  const [screenPhase, setScreenPhase] = useState("in");
  const [assignmentMode, setAssignmentMode] = useState("random");
  const [pendingMember, setPendingMember] = useState(null);
  const [lastAssignedMember, setLastAssignedMember] = useState(null);

  const [memberNames, setMemberNames] = useState(savedData.memberNames);
  const [members, setMembers] = useState(
    createMembersFromNames(savedData.memberNames)
  );
  const [resultText, setResultText] = useState("");
  const [countdown, setCountdown] = useState(5);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  const [groupSettings, setGroupSettings] = useState(savedData.groupSettings);
  const [leaderEnabled, setLeaderEnabled] = useState(savedData.leaderEnabled);

  const [draftGroupCount, setDraftGroupCount] = useState(
    savedData.groupSettings.length
  );
  const [useEqualCapacity, setUseEqualCapacity] = useState(true);
  const [equalCapacity, setEqualCapacity] = useState(2);
  const [customCapacities, setCustomCapacities] = useState(
    savedData.groupSettings.map((group) => group.capacity)
  );
  const [draftLeaderEnabled, setDraftLeaderEnabled] = useState(
    savedData.leaderEnabled
  );
  const [draftMemberText, setDraftMemberText] = useState(
    savedData.memberNames.join("\n")
  );

  const outTimerRef = useRef(null);
  const inTimerRef = useRef(null);

  useEffect(() => {
    const capacities = groupSettings.map((group) => group.capacity);
    const allSame = capacities.every((capacity) => capacity === capacities[0]);

    setUseEqualCapacity(allSame);
    setEqualCapacity(capacities[0] || 1);
    setCustomCapacities(capacities);
  }, [groupSettings]);

  useEffect(() => {
    return () => {
      clearTimeout(outTimerRef.current);
      clearTimeout(inTimerRef.current);
    };
  }, []);

  function navigateTo(nextScreen) {
    if (nextScreen === screen) return;

    clearTimeout(outTimerRef.current);
    clearTimeout(inTimerRef.current);

    setScreenPhase("out");

    outTimerRef.current = setTimeout(() => {
      setScreen(nextScreen);
      setScreenPhase("in");

      inTimerRef.current = setTimeout(() => {
        setScreenPhase("idle");
      }, 760);
    }, 260);
  }

  useEffect(() => {
    if (screen !== "result") return;

    setCountdown(5);

    const countdownTimer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(countdownTimer);
          setResultText("");
          setLastAssignedMember(null);
          navigateTo("home");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(countdownTimer);
  }, [screen]);

  function saveAppData(nextMemberNames, nextGroupSettings, nextLeaderEnabled) {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        memberNames: nextMemberNames,
        groupSettings: nextGroupSettings,
        leaderEnabled: nextLeaderEnabled,
      })
    );
  }

  function assignMemberToRandomGroup(memberId) {
    const selectedMember = members.find((member) => member.id === memberId);
    if (!selectedMember || selectedMember.assigned) return;

    const availableGroups = groupSettings.filter((group) => {
      const currentCount = members.filter(
        (member) => member.group === group.groupNumber
      ).length;
      return currentCount < group.capacity;
    });

    if (availableGroups.length === 0) {
      alert("배정 가능한 조가 없습니다.");
      return;
    }

    const randomIndex = Math.floor(Math.random() * availableGroups.length);
    const chosenGroup = availableGroups[randomIndex];

    const currentGroupMembers = members.filter(
      (member) => member.group === chosenGroup.groupNumber
    );
    const alreadyHasLeader = currentGroupMembers.some((member) => member.isLeader);

    let shouldBecomeLeader = false;

    if (leaderEnabled && !alreadyHasLeader) {
      const currentCount = currentGroupMembers.length;
      const remainingSlotsIncludingThisOne =
        chosenGroup.capacity - currentCount;

      if (remainingSlotsIncludingThisOne <= 1) {
        shouldBecomeLeader = true;
      } else {
        shouldBecomeLeader = Math.random() < 1 / remainingSlotsIncludingThisOne;
      }
    }

    const updatedMembers = members.map((member) =>
      member.id === memberId
        ? {
            ...member,
            assigned: true,
            group: chosenGroup.groupNumber,
            isLeader: shouldBecomeLeader,
          }
        : member
    );

    setMembers(updatedMembers);
    setLastAssignedMember({
      memberId,
      name: selectedMember.name,
      groupNumber: chosenGroup.groupNumber,
      isLeader: shouldBecomeLeader,
    });

    if (shouldBecomeLeader) {
      setResultText(
        `${selectedMember.name}님은 ${chosenGroup.groupNumber}조 조장으로 배치되었습니다.`
      );
    } else {
      setResultText(
        `${selectedMember.name}님은 ${chosenGroup.groupNumber}조에 배치되었습니다.`
      );
    }

    navigateTo("result");
  }

  function assignMemberToSpecificGroup(memberId, groupNumber) {
    const selectedMember = members.find((member) => member.id === memberId);
    if (!selectedMember || selectedMember.assigned) return;

    const targetGroup = groupSettings.find(
      (group) => group.groupNumber === groupNumber
    );
    if (!targetGroup) return;

    const currentGroupMembers = members.filter(
      (member) => member.group === groupNumber
    );

    if (currentGroupMembers.length >= targetGroup.capacity) {
      alert("해당 조는 이미 정원이 가득 찼습니다.");
      return;
    }

    const alreadyHasLeader = currentGroupMembers.some((member) => member.isLeader);

    let shouldBecomeLeader = false;

    if (leaderEnabled && !alreadyHasLeader) {
      const currentCount = currentGroupMembers.length;
      const remainingSlotsIncludingThisOne = targetGroup.capacity - currentCount;

      if (remainingSlotsIncludingThisOne <= 1) {
        shouldBecomeLeader = true;
      } else {
        shouldBecomeLeader = Math.random() < 1 / remainingSlotsIncludingThisOne;
      }
    }

    const updatedMembers = members.map((member) =>
      member.id === memberId
        ? {
            ...member,
            assigned: true,
            group: groupNumber,
            isLeader: shouldBecomeLeader,
          }
        : member
    );

    setMembers(updatedMembers);
    setLastAssignedMember({
      memberId,
      name: selectedMember.name,
      groupNumber,
      isLeader: shouldBecomeLeader,
    });

    if (shouldBecomeLeader) {
      setResultText(
        `${selectedMember.name}님은 ${groupNumber}조 조장으로 배치되었습니다.`
      );
    } else {
      setResultText(`${selectedMember.name}님은 ${groupNumber}조에 배치되었습니다.`);
    }

    setPendingMember(null);
    navigateTo("result");
  }

  function handleAssignMember(memberId) {
    const selectedMember = members.find((member) => member.id === memberId);
    if (!selectedMember || selectedMember.assigned) return;

    if (assignmentMode === "manual") {
      setPendingMember(selectedMember);
      navigateTo("chooseGroup");
      return;
    }

    assignMemberToRandomGroup(memberId);
  }

  function handleUndoLastAssignment() {
    if (!lastAssignedMember) return;

    const updatedMembers = members.map((member) =>
      member.id === lastAssignedMember.memberId
        ? {
            ...member,
            assigned: false,
            group: null,
            isLeader: false,
          }
        : member
    );

    setMembers(updatedMembers);
    setResultText("");
    setCountdown(5);
    setLastAssignedMember(null);

    if (assignmentMode === "manual") {
      setPendingMember(null);
    }

    navigateTo("apply");
  }

  function handleResetAllAssignments() {
    setMembers(createMembersFromNames(memberNames));
    setResultText("");
    setCountdown(5);
    setShowResetConfirm(false);
    setPendingMember(null);
    setLastAssignedMember(null);
    alert("모든 조의 배치가 초기화되었습니다.");
  }

  function handleOpenSettings() {
    setDraftGroupCount(groupSettings.length);

    const capacities = groupSettings.map((group) => group.capacity);
    const allSame = capacities.every((capacity) => capacity === capacities[0]);

    setUseEqualCapacity(allSame);
    setEqualCapacity(capacities[0] || 1);
    setCustomCapacities(capacities);
    setDraftLeaderEnabled(leaderEnabled);
    setDraftMemberText(memberNames.join("\n"));

    navigateTo("settings");
  }

  function handleChangeGroupCount(value) {
    const nextCount = Math.max(1, Number(value) || 1);
    setDraftGroupCount(nextCount);

    setCustomCapacities((prev) => {
      return Array.from({ length: nextCount }, (_, index) => prev[index] || 1);
    });
  }

  function handleAdjustGroupCount(delta) {
    handleChangeGroupCount(draftGroupCount + delta);
  }

  function handleAdjustEqualCapacity(delta) {
    setEqualCapacity((prev) => Math.max(1, Number(prev || 1) + delta));
  }

  function handleAdjustCustomCapacity(index, delta) {
    setCustomCapacities((prev) =>
      prev.map((capacity, i) =>
        i === index ? Math.max(1, Number(capacity || 1) + delta) : capacity
      )
    );
  }

  function handleSaveSettings() {
    const parsedNames = parseNamesFromText(draftMemberText);

    if (parsedNames.length === 0) {
      alert("참석자 명단을 1명 이상 입력해주세요.");
      return;
    }

    const uniqueNames = [...new Set(parsedNames)];

    if (uniqueNames.length !== parsedNames.length) {
      alert("중복된 이름이 있습니다. 중복 없이 입력해주세요.");
      return;
    }

    const sortedNames = [...uniqueNames].sort((a, b) =>
      a.localeCompare(b, "ko-KR")
    );

    const finalCapacities = useEqualCapacity
      ? Array.from(
          { length: draftGroupCount },
          () => Math.max(1, Number(equalCapacity) || 1)
        )
      : Array.from({ length: draftGroupCount }, (_, index) =>
          Math.max(1, Number(customCapacities[index]) || 1)
        );

    const totalCapacity = finalCapacities.reduce((sum, value) => sum + value, 0);

    if (totalCapacity < sortedNames.length) {
      alert(
        `현재 인원 수는 ${sortedNames.length}명인데, 최대 가능 인원 수는 ${totalCapacity}명입니다. 조 수나 조별 인원 수를 더 늘려주세요.`
      );
      return;
    }

    const nextGroupSettings = createGroupSettings(draftGroupCount, finalCapacities);

    setMemberNames(sortedNames);
    setMembers(createMembersFromNames(sortedNames));
    setGroupSettings(nextGroupSettings);
    setLeaderEnabled(draftLeaderEnabled);
    setResultText("");
    setCountdown(5);
    setPendingMember(null);
    setLastAssignedMember(null);

    saveAppData(sortedNames, nextGroupSettings, draftLeaderEnabled);

    alert(
      "설정이 저장되었습니다. 참석자 명단과 배정 설정이 반영되었고, 기존 배정 결과는 초기화되었습니다."
    );

    navigateTo("home");
  }

  const sortedMembers = useMemo(() => {
    return [...members].sort((a, b) => a.name.localeCompare(b.name, "ko-KR"));
  }, [members]);

  const isHome = screen === "home";
  const useVideoBackground =
    screen === "home" ||
    screen === "apply" ||
    screen === "chooseGroup" ||
    screen === "result" ||
    screen === "allResults" ||
    screen === "settings";

  const draftParsedNames = useMemo(
    () => parseNamesFromText(draftMemberText),
    [draftMemberText]
  );
  const currentDraftMemberCount = draftParsedNames.length;

  const maxPossibleCapacity = useMemo(() => {
    const capacities = useEqualCapacity
      ? Array.from(
          { length: Math.max(1, Number(draftGroupCount) || 1) },
          () => Math.max(1, Number(equalCapacity) || 1)
        )
      : Array.from(
          { length: Math.max(1, Number(draftGroupCount) || 1) },
          (_, index) => Math.max(1, Number(customCapacities[index]) || 1)
        );

    return capacities.reduce((sum, value) => sum + value, 0);
  }, [draftGroupCount, useEqualCapacity, equalCapacity, customCapacities]);

  const screenMotionClass =
    screenPhase === "out"
      ? "screen-build-out"
      : screenPhase === "in"
      ? "screen-build-in"
      : "";

  return (
    <>
      <style>{`
        @font-face {
          font-family: 'Paperlogy';
          src: url('/fonts/Paperlogy-4Regular.ttf') format('truetype');
          font-weight: 400;
          font-style: normal;
        }

        @font-face {
          font-family: 'MaplestoryBold';
          src: url('/fonts/Maplestory Bold.ttf') format('truetype');
          font-weight: 700;
          font-style: normal;
        }

        body {
          margin: 0;
          font-family: 'Paperlogy', sans-serif;
          background: #000;
        }

        * {
          box-sizing: border-box;
        }

        .pressable {
          transition:
            transform 0.18s cubic-bezier(0.22, 1, 0.36, 1),
            filter 0.2s ease,
            opacity 0.2s ease,
            box-shadow 0.2s ease;
          will-change: transform;
        }

        .pressable:active {
          transform: translateY(5px) scale(0.952);
          filter: brightness(0.96);
        }

        .pressable:disabled {
          transform: none !important;
          filter: none !important;
        }

        .screen-build-in {
          animation: screenBuildIn 0.52s cubic-bezier(0.22, 1, 0.36, 1) both;
        }

        .screen-build-out {
          animation: screenBuildOut 0.24s cubic-bezier(0.4, 0, 0.2, 1) both;
        }

        .screen-build-in .stagger-item {
          opacity: 0;
          transform: translateY(42px) scale(0.972);
          filter: blur(7px);
          animation: staggerIn 0.62s cubic-bezier(0.22, 1, 0.36, 1) forwards;
          animation-delay: var(--delay, 0ms);
        }

        .screen-build-out .stagger-item {
          animation: staggerOut 0.24s cubic-bezier(0.4, 0, 0.2, 1) forwards;
          animation-delay: var(--out-delay, 0ms);
        }

        @keyframes screenBuildIn {
          0% {
            opacity: 0;
            transform: translateY(24px) scale(0.992);
          }
          100% {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }

        @keyframes screenBuildOut {
          0% {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
          100% {
            opacity: 0;
            transform: translateY(-14px) scale(0.992);
          }
        }

        @keyframes staggerIn {
          0% {
            opacity: 0;
            transform: translateY(42px) scale(0.972);
            filter: blur(7px);
          }
          100% {
            opacity: 1;
            transform: translateY(0) scale(1);
            filter: blur(0);
          }
        }

        @keyframes staggerOut {
          0% {
            opacity: 1;
            transform: translateY(0) scale(1);
            filter: blur(0);
          }
          100% {
            opacity: 0;
            transform: translateY(-26px) scale(0.985);
            filter: blur(5px);
          }
        }

        .member-editor-scroll {
          scrollbar-width: auto;
          scrollbar-color: rgba(255,255,255,0.98) rgba(255,255,255,0.28);
        }

        .member-editor-scroll::-webkit-scrollbar {
          width: 22px;
        }

        .member-editor-scroll::-webkit-scrollbar-track {
          background: rgba(255,255,255,0.28);
          border-radius: 999px;
        }

        .member-editor-scroll::-webkit-scrollbar-thumb {
          background: rgba(255,255,255,0.98);
          border-radius: 999px;
          border: 4px solid rgba(255,255,255,0.28);
        }

        .member-editor-scroll::-webkit-scrollbar-thumb:hover {
          background: rgba(255,255,255,1);
        }
      `}</style>

      <div
        style={{
          minHeight: "100vh",
          position: "relative",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          padding: isHome ? "40px 72px" : "0px",
          overflow: "hidden",
          backgroundColor: useVideoBackground ? "#000" : "#f5f7fb",
          fontFamily: "'Paperlogy', sans-serif",
        }}
      >
        {useVideoBackground && (
          <>
            <video
              autoPlay
              muted
              loop
              playsInline
              style={{
                position: "absolute",
                inset: 0,
                width: "100%",
                height: "100%",
                objectFit: "cover",
                zIndex: 0,
              }}
            >
              <source src="/home-bg.mp4" type="video/mp4" />
            </video>

            <div
              style={{
                position: "absolute",
                inset: 0,
                background:
                  screen === "home"
                    ? "linear-gradient(to bottom, rgba(0,0,0,0.10), rgba(0,0,0,0.22))"
                    : "linear-gradient(to bottom, rgba(0,0,0,0.40), rgba(0,0,0,0.54))",
                zIndex: 1,
              }}
            />
          </>
        )}

        {screen === "home" ? (
          <div
            className={screenMotionClass}
            style={{
              position: "relative",
              zIndex: 2,
              width: "100%",
              maxWidth: "1500px",
              minHeight: "100vh",
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
              alignItems: "center",
              transform: "translateY(-56px)",
              paddingBottom: "90px",
            }}
          >
            <div
              className="stagger-item"
              style={{
                ...stagger(70),
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: "22px",
                width: "100%",
              }}
            >
              <div
                className="stagger-item"
                style={{
                  ...stagger(110),
                  width: "100%",
                  maxWidth: "980px",
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: "22px",
                }}
              >
                <button
                  className="pressable"
                  style={heroHalfGlassButtonStyle}
                  onClick={() => {
                    setAssignmentMode("random");
                    navigateTo("apply");
                  }}
                >
                  <span style={heroLabelStyle}>참석하기</span>
                </button>

                <button
                  className="pressable"
                  style={heroHalfGlassButtonStyle}
                  onClick={() => {
                    setAssignmentMode("manual");
                    navigateTo("apply");
                  }}
                >
                  <span style={heroLabelStyle}>지정 참석하기</span>
                </button>
              </div>

              <div
                className="stagger-item"
                style={{
                  ...stagger(170),
                  width: "100%",
                  maxWidth: "980px",
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: "22px",
                }}
              >
                <button
                  className="pressable"
                  style={glassSecondaryButtonStyle}
                  onClick={() => navigateTo("allResults")}
                >
                  결과 보기
                </button>

                <button
                  className="pressable"
                  style={glassSecondaryButtonStyle}
                  onClick={handleOpenSettings}
                >
                  설정
                </button>
              </div>
            </div>

            <div
              className="stagger-item"
              style={{
                ...stagger(250),
                position: "absolute",
                bottom: "26px",
                left: 0,
                right: 0,
                textAlign: "center",
                color: "rgba(255,255,255,0.78)",
                fontSize: "16px",
                fontFamily: "'Paperlogy', sans-serif",
                letterSpacing: "0.02em",
                textShadow: "0 2px 10px rgba(0,0,0,0.18)",
              }}
            >
              엠마오연구소 만듦
            </div>
          </div>
        ) : screen === "apply" ? (
          <div className={screenMotionClass} style={fullScreenPageStyle}>
            <div
              className="stagger-item"
              style={{
                ...stagger(20),
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "18px",
                marginBottom: "28px",
              }}
            >
              <div
                style={{
                  color: "#fff",
                  fontSize: "28px",
                  fontWeight: "bold",
                }}
              >
                {assignmentMode === "manual" ? "지정 참석하기" : "참석하기"}
              </div>

              <button
                className="pressable"
                style={{
                  ...topActionGlassButtonStyle,
                  background:
                    "linear-gradient(135deg, rgba(220,38,38,0.34), rgba(220,38,38,0.18))",
                  border: "1px solid rgba(255,255,255,0.18)",
                }}
                onClick={() => setShowResetConfirm(true)}
              >
                초기화 하기
              </button>
            </div>

            <div
              className="stagger-item"
              style={{
                ...stagger(80),
                color: "rgba(255,255,255,0.92)",
                fontSize: "34px",
                textAlign: "center",
                marginBottom: "24px",
                textShadow: "0 3px 14px rgba(0,0,0,0.20)",
              }}
            >
              본인의 이름을 선택하세요
            </div>

            <div
              className="stagger-item"
              style={{
                ...stagger(140),
                flex: 1,
                minHeight: 0,
                borderRadius: "34px",
                padding: "28px",
                background: "rgba(255,255,255,0.12)",
                border: "1px solid rgba(255,255,255,0.14)",
                backdropFilter: "blur(8px)",
                WebkitBackdropFilter: "blur(8px)",
                boxShadow:
                  "0 18px 50px rgba(0,0,0,0.16), inset 0 1px 0 rgba(255,255,255,0.12)",
                overflowY: "auto",
              }}
            >
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: "18px 20px",
                }}
              >
                {sortedMembers.map((member, index) => (
                  <button
                    key={member.id}
                    className="pressable stagger-item"
                    style={{
                      ...stagger(180 + index * 18, 0),
                      minHeight: "92px",
                      padding: "14px 18px",
                      borderRadius: "24px",
                      border: member.assigned
                        ? "1px solid #cbd5e1"
                        : "1px solid #e5e7eb",
                      backgroundColor: member.assigned ? "#e2e8f0" : "#ffffff",
                      color: member.assigned ? "#64748b" : "#111827",
                      fontFamily: "'Paperlogy', sans-serif",
                      fontSize: "32px",
                      fontWeight: "bold",
                      cursor: member.assigned ? "not-allowed" : "pointer",
                      textShadow: "none",
                      boxShadow: member.assigned
                        ? "none"
                        : "0 8px 18px rgba(0,0,0,0.10)",
                    }}
                    disabled={member.assigned}
                    onClick={() => handleAssignMember(member.id)}
                  >
                    {member.name} {member.assigned ? "(배치 완료)" : ""}
                  </button>
                ))}
              </div>
            </div>

            <div
              className="stagger-item"
              style={{
                ...stagger(240),
                marginTop: "24px",
                display: "flex",
                justifyContent: "center",
              }}
            >
              <button
                className="pressable"
                style={{
                  ...glassSecondaryButtonStyle,
                  maxWidth: "360px",
                  minHeight: "82px",
                  fontSize: "28px",
                }}
                onClick={() => navigateTo("home")}
              >
                뒤로 가기
              </button>
            </div>
          </div>
        ) : screen === "chooseGroup" ? (
          <div className={screenMotionClass} style={fullScreenPageStyle}>
            <div
              className="stagger-item"
              style={{
                ...stagger(30),
                color: "#fff",
                fontSize: "42px",
                fontWeight: "bold",
                textAlign: "center",
                marginBottom: "14px",
              }}
            >
              배정할 조를 선택하세요
            </div>

            <div
              className="stagger-item"
              style={{
                ...stagger(90),
                color: "rgba(255,255,255,0.92)",
                fontSize: "28px",
                textAlign: "center",
                marginBottom: "30px",
              }}
            >
              {pendingMember?.name}님을 어느 조에 넣을까요?
            </div>

            <div
              className="stagger-item"
              style={{
                ...stagger(150),
                flex: 1,
                minHeight: 0,
                borderRadius: "34px",
                padding: "28px",
                background: "rgba(255,255,255,0.12)",
                border: "1px solid rgba(255,255,255,0.14)",
                backdropFilter: "blur(8px)",
                WebkitBackdropFilter: "blur(8px)",
                boxShadow:
                  "0 18px 50px rgba(0,0,0,0.16), inset 0 1px 0 rgba(255,255,255,0.12)",
                overflowY: "auto",
              }}
            >
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(3, 1fr)",
                  gap: "20px",
                }}
              >
                {groupSettings.map((group, index) => {
                  const currentCount = members.filter(
                    (member) => member.group === group.groupNumber
                  ).length;

                  const isFull = currentCount >= group.capacity;

                  return (
                    <button
                      key={group.groupNumber}
                      className="pressable stagger-item"
                      style={{
                        ...stagger(190 + index * 28, 0),
                        minHeight: "130px",
                        borderRadius: "24px",
                        border: "1px solid rgba(255,255,255,0.22)",
                        background: isFull
                          ? "rgba(255,255,255,0.08)"
                          : "linear-gradient(135deg, rgba(255,255,255,0.18), rgba(255,255,255,0.06))",
                        color: "#ffffff",
                        fontSize: "32px",
                        fontWeight: "bold",
                        cursor: isFull ? "not-allowed" : "pointer",
                        opacity: isFull ? 0.5 : 1,
                      }}
                      disabled={isFull}
                      onClick={() =>
                        assignMemberToSpecificGroup(
                          pendingMember.id,
                          group.groupNumber
                        )
                      }
                    >
                      {group.groupNumber}조
                      <br />
                      <span style={{ fontSize: "20px" }}>
                        {currentCount}/{group.capacity}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div
              className="stagger-item"
              style={{
                ...stagger(280),
                marginTop: "24px",
                display: "flex",
                justifyContent: "center",
              }}
            >
              <button
                className="pressable"
                style={{
                  ...glassSecondaryButtonStyle,
                  maxWidth: "360px",
                  minHeight: "82px",
                  fontSize: "28px",
                }}
                onClick={() => {
                  setPendingMember(null);
                  navigateTo("apply");
                }}
              >
                뒤로 가기
              </button>
            </div>
          </div>
        ) : screen === "allResults" ? (
          <div className={screenMotionClass} style={fullScreenPageStyle}>
            <div
              style={{
                position: "relative",
                marginBottom: "24px",
                textAlign: "center",
              }}
            >
              <button
                className="pressable stagger-item"
                style={{
                  ...stagger(20),
                  ...topActionGlassButtonStyle,
                  minWidth: "220px",
                  minHeight: "82px",
                  fontSize: "26px",
                  position: "absolute",
                  right: 0,
                  top: 0,
                }}
                onClick={() => navigateTo("home")}
              >
                홈으로
              </button>

              <div
                className="stagger-item"
                style={{
                  ...stagger(60),
                  fontFamily: "'MaplestoryBold', sans-serif",
                  fontSize: "56px",
                  lineHeight: 1.1,
                  color: "#ffffff",
                  textShadow: "0 6px 20px rgba(0,0,0,0.22)",
                  marginBottom: "10px",
                }}
              >
                결과 보기
              </div>

              <div
                className="stagger-item"
                style={{
                  ...stagger(110),
                  fontFamily: "'Paperlogy', sans-serif",
                  fontSize: "22px",
                  color: "rgba(255,255,255,0.90)",
                  textShadow: "0 2px 10px rgba(0,0,0,0.18)",
                }}
              >
                현재 참석자 수: {memberNames.length}명
              </div>
            </div>

            <div
              className="stagger-item"
              style={{
                ...stagger(170),
                flex: 1,
                minHeight: 0,
                borderRadius: "34px",
                padding: "24px",
                background: "rgba(255,255,255,0.10)",
                border: "1px solid rgba(255,255,255,0.14)",
                backdropFilter: "blur(10px)",
                WebkitBackdropFilter: "blur(10px)",
                boxShadow:
                  "0 18px 50px rgba(0,0,0,0.18), inset 0 1px 0 rgba(255,255,255,0.10)",
                overflowY: "auto",
              }}
            >
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
                  gap: "20px",
                }}
              >
                {groupSettings.map((group, index) => {
                  const groupMembers = members.filter(
                    (member) => member.group === group.groupNumber
                  );

                  return (
                    <div
                      key={group.groupNumber}
                      className="stagger-item"
                      style={{
                        ...stagger(210 + index * 35, 0),
                        backgroundColor: "#ffffff",
                        borderRadius: "28px",
                        padding: "22px 22px 18px",
                        boxShadow: "0 14px 26px rgba(0,0,0,0.12)",
                        border: "1px solid #e5e7eb",
                        minHeight: "280px",
                        display: "flex",
                        flexDirection: "column",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          marginBottom: "16px",
                          paddingBottom: "14px",
                          borderBottom: "1px solid #e5e7eb",
                        }}
                      >
                        <div
                          style={{
                            fontSize: "30px",
                            fontWeight: "bold",
                            color: "#111827",
                          }}
                        >
                          {group.groupNumber}조
                        </div>

                        <div
                          style={{
                            fontSize: "18px",
                            color: "#475569",
                            fontWeight: "bold",
                          }}
                        >
                          정원 {group.capacity}명
                        </div>
                      </div>

                      {groupMembers.length > 0 ? (
                        <div
                          style={{
                            display: "flex",
                            flexDirection: "column",
                            gap: "10px",
                          }}
                        >
                          {groupMembers.map((member, memberIndex) => (
                            <div
                              key={member.id}
                              className="stagger-item"
                              style={{
                                ...stagger(250 + index * 35 + memberIndex * 16, 0),
                                backgroundColor: member.isLeader ? "#eff6ff" : "#f8fafc",
                                border: member.isLeader
                                  ? "1px solid #bfdbfe"
                                  : "1px solid #e5e7eb",
                                borderRadius: "16px",
                                padding: "14px 16px",
                                color: "#111827",
                                fontSize: "24px",
                                fontWeight: "bold",
                                lineHeight: 1.3,
                              }}
                            >
                              {member.name} {member.isLeader ? "(조장)" : ""}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div
                          style={{
                            flex: 1,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            backgroundColor: "#f8fafc",
                            border: "1px dashed #cbd5e1",
                            borderRadius: "18px",
                            color: "#64748b",
                            fontSize: "22px",
                            fontWeight: "bold",
                            minHeight: "140px",
                          }}
                        >
                          아직 배치된 사람이 없습니다.
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : screen === "settings" ? (
          <div className={screenMotionClass} style={fullScreenPageStyle}>
            <div
              className="stagger-item"
              style={{
                ...stagger(30),
                textAlign: "center",
                marginBottom: "26px",
              }}
            >
              <div
                style={{
                  fontFamily: "'MaplestoryBold', sans-serif",
                  fontSize: "56px",
                  lineHeight: 1.1,
                  color: "#ffffff",
                  textShadow: "0 6px 20px rgba(0,0,0,0.22)",
                  marginBottom: "10px",
                }}
              >
                설정
              </div>
            </div>

            <div
              className="stagger-item"
              style={{
                ...stagger(110),
                flex: 1,
                minHeight: 0,
                borderRadius: "34px",
                padding: "26px",
                background: "rgba(255,255,255,0.10)",
                border: "1px solid rgba(255,255,255,0.14)",
                backdropFilter: "blur(10px)",
                WebkitBackdropFilter: "blur(10px)",
                boxShadow:
                  "0 18px 50px rgba(0,0,0,0.18), inset 0 1px 0 rgba(255,255,255,0.10)",
                display: "grid",
                gridTemplateColumns: "1.05fr 0.95fr",
                gap: "22px",
                overflow: "hidden",
              }}
            >
              <div
                className="stagger-item"
                style={{
                  ...stagger(160),
                  background: "rgba(255,255,255,0.14)",
                  border: "1px solid rgba(255,255,255,0.16)",
                  borderRadius: "28px",
                  padding: "22px",
                  display: "flex",
                  flexDirection: "column",
                  minHeight: 0,
                }}
              >
                <div
                  style={{
                    color: "#ffffff",
                    fontSize: "28px",
                    fontWeight: "bold",
                    marginBottom: "14px",
                  }}
                >
                  참석자 명단
                </div>

                <textarea
                  className="member-editor-scroll"
                  value={draftMemberText}
                  onChange={(e) => setDraftMemberText(e.target.value)}
                  placeholder={"한 줄에 한 명씩 입력하세요\n예:\n김민수\n이서연\n박지훈"}
                  style={{
                    flex: 1,
                    minHeight: 0,
                    width: "100%",
                    padding: "18px",
                    fontSize: "20px",
                    borderRadius: "22px",
                    border: "1px solid #dbe4ee",
                    backgroundColor: "#ffffff",
                    color: "#111827",
                    boxSizing: "border-box",
                    resize: "none",
                    lineHeight: 1.6,
                    fontFamily: "'Paperlogy', sans-serif",
                    marginBottom: "16px",
                    overflowY: "auto",
                  }}
                />

                <div
                  style={{
                    color: "rgba(255,255,255,0.96)",
                    fontSize: "20px",
                    lineHeight: 1.6,
                    fontFamily: "'Paperlogy', sans-serif",
                    fontWeight: "bold",
                  }}
                >
                  현재 인원 수 : {currentDraftMemberCount} (최대 가능 인원 수 : {maxPossibleCapacity})
                </div>
              </div>

              <div
                className="stagger-item"
                style={{
                  ...stagger(220),
                  background: "rgba(255,255,255,0.14)",
                  border: "1px solid rgba(255,255,255,0.16)",
                  borderRadius: "28px",
                  padding: "22px",
                  overflowY: "auto",
                }}
              >
                <div className="stagger-item" style={{ ...stagger(260), marginBottom: "22px" }}>
                  <div style={glassSettingRowStyle}>
                    <label style={{ ...glassLabelStyle, marginBottom: 0 }}>
                      조의 개수는?
                    </label>
                    <div style={stepperStyle}>
                      <button
                        type="button"
                        className="pressable"
                        style={arrowOnlyButtonStyle}
                        onClick={() => handleAdjustGroupCount(-1)}
                      >
                        <ArrowIcon direction="down" />
                      </button>
                      <div style={stepperValueStyle}>{draftGroupCount}</div>
                      <button
                        type="button"
                        className="pressable"
                        style={arrowOnlyButtonStyle}
                        onClick={() => handleAdjustGroupCount(1)}
                      >
                        <ArrowIcon direction="up" />
                      </button>
                    </div>
                  </div>
                </div>

                <div className="stagger-item" style={{ ...stagger(320), marginBottom: "22px" }}>
                  <div style={glassSettingRowStyle}>
                    <label style={{ ...glassLabelStyle, marginBottom: 0 }}>
                      조의 인원은?
                    </label>

                    {useEqualCapacity ? (
                      <div style={stepperStyle}>
                        <button
                          type="button"
                          className="pressable"
                          style={arrowOnlyButtonStyle}
                          onClick={() => handleAdjustEqualCapacity(-1)}
                        >
                          <ArrowIcon direction="down" />
                        </button>
                        <div style={stepperValueStyle}>{equalCapacity}</div>
                        <button
                          type="button"
                          className="pressable"
                          style={arrowOnlyButtonStyle}
                          onClick={() => handleAdjustEqualCapacity(1)}
                        >
                          <ArrowIcon direction="up" />
                        </button>
                      </div>
                    ) : (
                      <div
                        style={{
                          color: "rgba(255,255,255,0.90)",
                          fontSize: "16px",
                          fontWeight: "bold",
                        }}
                      >
                        아래에서 조별로 조정
                      </div>
                    )}
                  </div>
                </div>

                <div className="stagger-item" style={{ ...stagger(380), marginBottom: "22px" }}>
                  <label style={glassLabelStyle}>조별 인원을</label>
                  <div style={glassOptionBoxStyle}>
                    <label style={glassRadioLabelStyle}>
                      <input
                        type="radio"
                        checked={useEqualCapacity}
                        onChange={() => setUseEqualCapacity(true)}
                      />
                      같게 하기
                    </label>

                    <label style={glassRadioLabelStyle}>
                      <input
                        type="radio"
                        checked={!useEqualCapacity}
                        onChange={() => setUseEqualCapacity(false)}
                      />
                      다르게 하기
                    </label>
                  </div>
                </div>

                {!useEqualCapacity && (
                  <div className="stagger-item" style={{ ...stagger(440), marginBottom: "22px" }}>
                    <div
                      style={{
                        color: "#ffffff",
                        fontSize: "22px",
                        fontWeight: "bold",
                        marginBottom: "12px",
                      }}
                    >
                      조별 인원 조정
                    </div>

                    <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                      {Array.from({ length: draftGroupCount }, (_, index) => (
                        <div
                          key={index}
                          className="stagger-item"
                          style={{
                            ...stagger(470 + index * 20, 0),
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: "12px",
                            background: "rgba(255,255,255,0.10)",
                            border: "1px solid rgba(255,255,255,0.14)",
                            borderRadius: "18px",
                            padding: "12px 14px",
                          }}
                        >
                          <div
                            style={{
                              minWidth: "56px",
                              color: "#ffffff",
                              fontWeight: "bold",
                              fontSize: "18px",
                            }}
                          >
                            {index + 1}조
                          </div>

                          <div style={stepperStyle}>
                            <button
                              type="button"
                              className="pressable"
                              style={arrowOnlyButtonStyle}
                              onClick={() => handleAdjustCustomCapacity(index, -1)}
                            >
                              <ArrowIcon direction="down" />
                            </button>
                            <div style={stepperValueStyle}>
                              {customCapacities[index] || 1}
                            </div>
                            <button
                              type="button"
                              className="pressable"
                              style={arrowOnlyButtonStyle}
                              onClick={() => handleAdjustCustomCapacity(index, 1)}
                            >
                              <ArrowIcon direction="up" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="stagger-item" style={{ ...stagger(520), marginBottom: "8px" }}>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "14px",
                    }}
                  >
                    <label style={{ ...glassLabelStyle, marginBottom: 0 }}>
                      조장 뽑기
                    </label>

                    <button
                      type="button"
                      className="pressable"
                      onClick={() => setDraftLeaderEnabled((prev) => !prev)}
                      style={{
                        width: "170px",
                        height: "52px",
                        flexShrink: 0,
                        border: "none",
                        borderRadius: "999px",
                        cursor: "pointer",
                        backgroundColor: draftLeaderEnabled ? "#22c55e" : "#ef4444",
                        position: "relative",
                        transition: "all 0.2s ease",
                        boxShadow: "inset 0 2px 6px rgba(0,0,0,0.18)",
                        padding: "0 14px",
                      }}
                    >
                      <span
                        style={{
                          position: "absolute",
                          left: draftLeaderEnabled ? "calc(100% - 82px)" : "6px",
                          top: "6px",
                          width: "70px",
                          height: "40px",
                          borderRadius: "999px",
                          backgroundColor: "#ffffff",
                          transition: "all 0.2s ease",
                          boxShadow: "0 4px 12px rgba(0,0,0,0.18)",
                        }}
                      />
                      <div
                        style={{
                          position: "relative",
                          zIndex: 1,
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          width: "100%",
                          height: "100%",
                          color: "#ffffff",
                          fontWeight: "bold",
                          fontSize: "16px",
                          padding: "0 8px",
                        }}
                      >
                        <span style={{ opacity: draftLeaderEnabled ? 1 : 0.7 }}>ON</span>
                        <span style={{ opacity: draftLeaderEnabled ? 0.7 : 1 }}>OFF</span>
                      </div>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div
              className="stagger-item"
              style={{
                ...stagger(620),
                marginTop: "22px",
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "16px",
                maxWidth: "720px",
                width: "100%",
                alignSelf: "center",
              }}
            >
              <button
                className="pressable"
                style={{
                  ...glassSecondaryButtonStyle,
                  minHeight: "86px",
                  fontSize: "28px",
                }}
                onClick={handleSaveSettings}
              >
                설정 저장
              </button>

              <button
                className="pressable"
                style={{
                  ...glassSecondaryButtonStyle,
                  minHeight: "86px",
                  fontSize: "28px",
                  background:
                    "linear-gradient(135deg, rgba(255,255,255,0.12), rgba(255,255,255,0.04))",
                }}
                onClick={() => navigateTo("home")}
              >
                취소
              </button>
            </div>
          </div>
        ) : (
          <div
            className={screenMotionClass}
            style={{
              position: "relative",
              zIndex: 2,
              width: "100%",
              maxWidth: "520px",
              backgroundColor: "white",
              borderRadius: "20px",
              padding: "32px 24px",
              boxShadow: "0 10px 30px rgba(0,0,0,0.18)",
              textAlign: "center",
            }}
          >
            <h1
              className="stagger-item"
              style={{
                ...stagger(30),
                marginBottom: "20px",
                color: "#222",
                fontFamily: "'Paperlogy', sans-serif",
              }}
            >
              배정 결과
            </h1>

            <div
              className="stagger-item"
              style={{
                ...stagger(100),
                fontSize: "24px",
                fontWeight: "bold",
                lineHeight: 1.5,
                marginBottom: "24px",
                color: "#2563eb",
                fontFamily: "'MaplestoryBold', sans-serif",
              }}
            >
              {resultText}
            </div>

            <div
              className="stagger-item"
              style={{
                ...stagger(170),
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "12px",
                marginBottom: "16px",
              }}
            >
              <button
                className="pressable"
                style={{
                  ...buttonStyle,
                  backgroundColor: "#ef4444",
                  fontFamily: "'Paperlogy', sans-serif",
                }}
                onClick={handleUndoLastAssignment}
              >
                잘못 눌렀어요
              </button>

              <button
                className="pressable"
                style={{
                  ...buttonStyle,
                  fontFamily: "'Paperlogy', sans-serif",
                }}
                onClick={() => {
                  setResultText("");
                  setCountdown(5);
                  setLastAssignedMember(null);
                  navigateTo("home");
                }}
              >
                홈으로 가기
              </button>
            </div>

            <p
              className="stagger-item"
              style={{
                ...stagger(230),
                color: "#666",
                fontSize: "18px",
                marginBottom: "0",
                fontFamily: "'Paperlogy', sans-serif",
              }}
            >
              {countdown}초 후 초기 화면으로 돌아갑니다
            </p>
          </div>
        )}

        {showResetConfirm && (
          <div
            style={{
              position: "fixed",
              inset: 0,
              backgroundColor: "rgba(0,0,0,0.45)",
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
              zIndex: 50,
              padding: "24px",
            }}
          >
            <div
              className="screen-build-in"
              style={{
                width: "100%",
                maxWidth: "420px",
                backgroundColor: "white",
                borderRadius: "20px",
                padding: "28px 24px",
                boxShadow: "0 20px 60px rgba(0,0,0,0.25)",
                textAlign: "center",
              }}
            >
              <h2
                className="stagger-item"
                style={{
                  ...stagger(20),
                  marginTop: 0,
                  marginBottom: "16px",
                  color: "#111827",
                  fontSize: "24px",
                  fontFamily: "'Paperlogy', sans-serif",
                }}
              >
                초기화 확인
              </h2>

              <p
                className="stagger-item"
                style={{
                  ...stagger(80),
                  marginBottom: "24px",
                  color: "#374151",
                  lineHeight: 1.6,
                  fontFamily: "'Paperlogy', sans-serif",
                }}
              >
                그동안의 모든 선택 결과가 초기화 됩니다.
                <br />
                진행하시겠습니까?
              </p>

              <div
                className="stagger-item"
                style={{
                  ...stagger(140),
                  display: "flex",
                  gap: "12px",
                }}
              >
                <button
                  className="pressable"
                  style={{
                    ...buttonStyle,
                    backgroundColor: "#dc2626",
                    fontFamily: "'Paperlogy', sans-serif",
                  }}
                  onClick={handleResetAllAssignments}
                >
                  예
                </button>

                <button
                  className="pressable"
                  style={{
                    ...buttonStyle,
                    backgroundColor: "#6b7280",
                    fontFamily: "'Paperlogy', sans-serif",
                  }}
                  onClick={() => setShowResetConfirm(false)}
                >
                  아니오
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

const fullScreenPageStyle = {
  position: "relative",
  zIndex: 2,
  width: "100%",
  height: "100vh",
  padding: "38px 46px 34px",
  display: "flex",
  flexDirection: "column",
};

const buttonStyle = {
  padding: "16px",
  fontSize: "18px",
  fontWeight: "bold",
  borderRadius: "12px",
  border: "none",
  backgroundColor: "#2563eb",
  color: "white",
  cursor: "pointer",
  width: "100%",
};

const heroHalfGlassButtonStyle = {
  width: "100%",
  minHeight: "260px",
  borderRadius: "40px",
  border: "1px solid rgba(255,255,255,0.24)",
  background:
    "linear-gradient(135deg, rgba(255,255,255,0.18), rgba(255,255,255,0.06))",
  boxShadow:
    "0 20px 45px rgba(0,0,0,0.14), inset 0 1px 0 rgba(255,255,255,0.20)",
  backdropFilter: "blur(8px)",
  WebkitBackdropFilter: "blur(8px)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  cursor: "pointer",
  padding: "24px",
};

const heroLabelStyle = {
  fontFamily: "'MaplestoryBold', sans-serif",
  fontSize: "44px",
  lineHeight: 1.2,
  color: "#ffffff",
  textShadow: "0 4px 18px rgba(0,0,0,0.20)",
};

const glassSecondaryButtonStyle = {
  width: "100%",
  minHeight: "110px",
  borderRadius: "28px",
  border: "1px solid rgba(255,255,255,0.22)",
  background:
    "linear-gradient(135deg, rgba(255,255,255,0.16), rgba(255,255,255,0.05))",
  boxShadow:
    "0 14px 30px rgba(0,0,0,0.12), inset 0 1px 0 rgba(255,255,255,0.18)",
  backdropFilter: "blur(7px)",
  WebkitBackdropFilter: "blur(7px)",
  color: "#ffffff",
  fontFamily: "'Paperlogy', sans-serif",
  fontSize: "30px",
  fontWeight: "bold",
  textShadow: "0 2px 10px rgba(0,0,0,0.18)",
  cursor: "pointer",
};

const topActionGlassButtonStyle = {
  minWidth: "220px",
  minHeight: "70px",
  padding: "12px 18px",
  borderRadius: "20px",
  border: "1px solid rgba(255,255,255,0.18)",
  background:
    "linear-gradient(135deg, rgba(255,255,255,0.18), rgba(255,255,255,0.08))",
  color: "#ffffff",
  fontSize: "22px",
  fontWeight: "bold",
  textShadow: "0 2px 8px rgba(0,0,0,0.18)",
  boxShadow:
    "0 10px 24px rgba(0,0,0,0.12), inset 0 1px 0 rgba(255,255,255,0.12)",
  backdropFilter: "blur(6px)",
  WebkitBackdropFilter: "blur(6px)",
  cursor: "pointer",
};

const glassLabelStyle = {
  display: "block",
  marginBottom: "10px",
  color: "#ffffff",
  fontWeight: "bold",
  fontSize: "24px",
  textShadow: "0 2px 10px rgba(0,0,0,0.18)",
};

const glassSettingRowStyle = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "16px",
};

const stepperStyle = {
  display: "flex",
  alignItems: "center",
  gap: "14px",
};

const arrowOnlyButtonStyle = {
  width: "52px",
  height: "52px",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  border: "none",
  background: "transparent",
  padding: 0,
  cursor: "pointer",
  opacity: 0.98,
};

const stepperValueStyle = {
  minWidth: "72px",
  height: "56px",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "0 16px",
  borderRadius: "16px",
  backgroundColor: "#ffffff",
  color: "#111827",
  fontSize: "24px",
  fontWeight: "bold",
};

const glassOptionBoxStyle = {
  display: "flex",
  flexDirection: "column",
  gap: "10px",
  background: "rgba(255,255,255,0.12)",
  border: "1px solid rgba(255,255,255,0.16)",
  borderRadius: "18px",
  padding: "16px",
};

const glassRadioLabelStyle = {
  display: "flex",
  alignItems: "center",
  gap: "8px",
  color: "#ffffff",
  fontSize: "18px",
  fontWeight: "bold",
};