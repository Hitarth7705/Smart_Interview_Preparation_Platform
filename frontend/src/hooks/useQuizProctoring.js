import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  recordQuizViolation,
} from "../services/quizService";

const useQuizProctoring = ({
  sessionId,
  enabled = false,
  onViolation,
  onCompleted,
  onError,
} = {}) => {
  const [isFullscreen, setIsFullscreen] =
    useState(Boolean(document.fullscreenElement));

  const [warning, setWarning] = useState("");

  const activeRef = useRef(false);
  const lastViolationRef = useRef(0);
  const queueRef = useRef(Promise.resolve());
  const pendingRef = useRef([]);

  const callbacksRef = useRef({
    onViolation,
    onCompleted,
    onError,
  });

  useEffect(() => {
    callbacksRef.current = {
      onViolation,
      onCompleted,
      onError,
    };
  }, [onViolation, onCompleted, onError]);

  // ========================================
  // ENTER FULLSCREEN
  // ========================================

  const enterFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        if (
          !document.documentElement.requestFullscreen
        ) {
          throw new Error(
            "Fullscreen is not supported."
          );
        }

        await document.documentElement
          .requestFullscreen();
      }

      const fullscreen = Boolean(
        document.fullscreenElement
      );

      setIsFullscreen(fullscreen);

      if (!fullscreen) {
        throw new Error(
          "Fullscreen permission was denied."
        );
      }

      setWarning("");

      return true;

    } catch (error) {
      setWarning(
        error.message ||
        "Please allow fullscreen mode."
      );

      return false;
    }
  }, []);

  // ========================================
  // STOP MONITORING
  // ========================================

  const stopProctoring = useCallback(async () => {
    activeRef.current = false;
    setWarning("");

    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch (error) {
      console.error(
        "Fullscreen cleanup failed:",
        error
      );
    }

    setIsFullscreen(
      Boolean(document.fullscreenElement)
    );
  }, []);

  // ========================================
  // SEND PENDING VIOLATIONS
  // ========================================

  const flushViolations = useCallback(() => {
    const task = queueRef.current
      .catch(() => {})
      .then(async () => {
        while (pendingRef.current.length) {
          const event = pendingRef.current[0];

          const response =
            await recordQuizViolation(
              event.sessionId,
              event.type,
              event.eventId
            );

          pendingRef.current.shift();

          if (response.completed) {
            activeRef.current = false;
            pendingRef.current = [];

            callbacksRef.current
              .onCompleted?.(response.result);

            return response;
          }

          callbacksRef.current
            .onViolation?.(response);
        }

        return null;
      });

    queueRef.current = task;

    return task;
  }, []);

  // ========================================
  // RECORD VIOLATION
  // ========================================

  const reportViolation = useCallback(
    (type) => {
      if (!activeRef.current || !sessionId) {
        return;
      }

      const now = Date.now();

      // Avoid counting related browser events
      // multiple times within a short interval.

      if (now - lastViolationRef.current < 1500) {
        return;
      }

      lastViolationRef.current = now;

      const eventId =
        window.crypto?.randomUUID?.() ||
        `${now}-${Math.random()
          .toString(36)
          .slice(2)}`;

      const message =
        type === "fullscreen_exit"
          ? "You exited fullscreen mode."
          : "You switched browser tabs.";

      setWarning(message);

      pendingRef.current.push({
        sessionId,
        type,
        eventId,
      });

      flushViolations().catch((error) => {
        setWarning(
          "Violation reporting failed. " +
          "Please restore your connection."
        );

        callbacksRef.current
          .onError?.(error.message);
      });
    },
    [sessionId, flushViolations]
  );

  // ========================================
  // BROWSER EVENT MONITORING
  // ========================================

  useEffect(() => {
    activeRef.current =
      Boolean(enabled && sessionId);

    if (!activeRef.current) {
      return;
    }

    const handleVisibilityChange = () => {
      if (document.hidden) {
        reportViolation("tab_switch");
      }
    };

    const handleFullscreenChange = () => {
      const fullscreen = Boolean(
        document.fullscreenElement
      );

      setIsFullscreen(fullscreen);

      if (!fullscreen) {
        reportViolation("fullscreen_exit");
      }
    };

    const handleOnline = () => {
      flushViolations().catch((error) => {
        callbacksRef.current
          .onError?.(error.message);
      });
    };

    document.addEventListener(
      "visibilitychange",
      handleVisibilityChange
    );

    document.addEventListener(
      "fullscreenchange",
      handleFullscreenChange
    );

    window.addEventListener(
      "online",
      handleOnline
    );

    return () => {
      activeRef.current = false;

      document.removeEventListener(
        "visibilitychange",
        handleVisibilityChange
      );

      document.removeEventListener(
        "fullscreenchange",
        handleFullscreenChange
      );

      window.removeEventListener(
        "online",
        handleOnline
      );
    };
  }, [
    enabled,
    sessionId,
    reportViolation,
    flushViolations,
  ]);

  useEffect(() => {
    return () => {
      activeRef.current = false;

      if (document.fullscreenElement) {
        document.exitFullscreen()
          .catch(() => {});
      }
    };
  }, []);

  return {
    isFullscreen,
    warning,
    setWarning,
    enterFullscreen,
    resumeFullscreen: enterFullscreen,
    stopProctoring,
    flushViolations,
  };
};

export default useQuizProctoring;