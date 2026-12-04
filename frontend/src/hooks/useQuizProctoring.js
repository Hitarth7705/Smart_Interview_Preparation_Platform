import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

const useQuizProctoring = ({
  maxViolations = 3,
  onMaxViolations,
} = {}) => {

  const [isStarted, setIsStarted] = useState(false);

  const [isFullscreen, setIsFullscreen] =
    useState(false);

  const [violationCount, setViolationCount] =
    useState(0);

  const [warning, setWarning] = useState("");

  // ========================================
  // Refs
  // ========================================

  const lastViolationTime = useRef(0);

  const violationCountRef = useRef(0);

  const activeRef = useRef(false);

  const terminatedRef = useRef(false);

  const onMaxViolationsRef = useRef(
    onMaxViolations
  );

  useEffect(() => {
    onMaxViolationsRef.current =
      onMaxViolations;
  }, [onMaxViolations]);

  // ========================================
  // Record Proctoring Violation
  // ========================================

  const recordViolation = useCallback(
    (message) => {

      if (
        !activeRef.current ||
        terminatedRef.current
      ) {
        return;
      }

      const now = Date.now();

      // Prevent duplicate violations when
      // multiple browser events fire together.

      if (
        now - lastViolationTime.current < 1500
      ) {
        return;
      }

      lastViolationTime.current = now;

      violationCountRef.current += 1;

      const count = violationCountRef.current;

      setViolationCount(count);
      setWarning(message);

      // Automatically end after 3 violations.

      if (count >= maxViolations) {

        terminatedRef.current = true;
        activeRef.current = false;

        setIsStarted(false);

        onMaxViolationsRef.current?.(count);
      }

    },
    [maxViolations]
  );

  // ========================================
  // Start Proctored Quiz
  // ========================================

  const startProctoredQuiz = useCallback(
    async () => {

      if (
        activeRef.current ||
        terminatedRef.current
      ) {
        return false;
      }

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

        if (!document.fullscreenElement) {
          throw new Error(
            "Fullscreen permission was denied."
          );
        }

        activeRef.current = true;

        setIsStarted(true);
        setIsFullscreen(true);
        setWarning("");

        return true;

      } catch (error) {

        console.error(
          "Could not enter fullscreen:",
          error
        );

        setWarning(
          "Fullscreen permission was not granted. " +
          "Please allow fullscreen mode and try again."
        );

        return false;
      }

    },
    []
  );

  // ========================================
  // Resume Fullscreen
  // ========================================

  const resumeFullscreen = useCallback(
    async () => {

      if (
        !activeRef.current ||
        terminatedRef.current
      ) {
        return false;
      }

      try {

        if (!document.fullscreenElement) {
          await document.documentElement
            .requestFullscreen();
        }

        const fullscreen = Boolean(
          document.fullscreenElement
        );

        setIsFullscreen(fullscreen);

        if (!fullscreen) {
          throw new Error(
            "Unable to restore fullscreen."
          );
        }

        // Do not reset violation count here.

        setWarning("");

        return true;

      } catch (error) {

        console.error(
          "Could not resume fullscreen:",
          error
        );

        setWarning(
          "Unable to restore fullscreen. " +
          "Please try again."
        );

        return false;
      }

    },
    []
  );

  // ========================================
  // Stop Proctoring
  // ========================================

  const stopProctoring = useCallback(
    async () => {

      // Disable monitoring before exiting fullscreen.
      // This prevents normal quiz completion from
      // being counted as a violation.

      activeRef.current = false;

      setIsStarted(false);
      setWarning("");

      if (document.fullscreenElement) {

        try {

          await document.exitFullscreen();

        } catch (error) {

          console.error(
            "Could not exit fullscreen:",
            error
          );
        }
      }

      setIsFullscreen(
        Boolean(document.fullscreenElement)
      );

    },
    []
  );

  // ========================================
  // Reset For New Quiz
  // ========================================

  const resetProctoring = useCallback(() => {

    if (activeRef.current) return;

    violationCountRef.current = 0;

    lastViolationTime.current = 0;

    terminatedRef.current = false;

    setViolationCount(0);
    setIsStarted(false);

    setIsFullscreen(
      Boolean(document.fullscreenElement)
    );

    setWarning("");

  }, []);

  // ========================================
  // Browser Event Monitoring
  // ========================================

  useEffect(() => {

    const handleVisibilityChange = () => {

      if (
        activeRef.current &&
        document.hidden
      ) {

        recordViolation(
          "You switched tabs or left the quiz window."
        );
      }
    };

    const handleFullscreenChange = () => {

      const fullscreen = Boolean(
        document.fullscreenElement
      );

      setIsFullscreen(fullscreen);

      if (
        activeRef.current &&
        !fullscreen
      ) {

        recordViolation(
          "You exited fullscreen mode."
        );
      }
    };

    document.addEventListener(
      "visibilitychange",
      handleVisibilityChange
    );

    document.addEventListener(
      "fullscreenchange",
      handleFullscreenChange
    );

    return () => {

      document.removeEventListener(
        "visibilitychange",
        handleVisibilityChange
      );

      document.removeEventListener(
        "fullscreenchange",
        handleFullscreenChange
      );
    };

  }, [recordViolation]);

  // ========================================
  // Cleanup When Leaving Quiz Page
  // ========================================

  useEffect(() => {

    return () => {

      const wasActive = activeRef.current;

      activeRef.current = false;

      if (
        wasActive &&
        document.fullscreenElement
      ) {

        document.exitFullscreen().catch(
          (error) => {

            console.error(
              "Fullscreen cleanup failed:",
              error
            );
          }
        );
      }
    };

  }, []);

  // ========================================
  // Return Hook Functions
  // ========================================

  return {
    isStarted,
    isFullscreen,
    violationCount,
    warning,
    setWarning,
    startProctoredQuiz,
    stopProctoring,
    resumeFullscreen,
    resetProctoring,
  };
};

export default useQuizProctoring;