
import React from "react";
import { motion } from "framer-motion";
import {
  Code2,
  Braces,
  Terminal,
  Binary,
  Command,
} from "lucide-react";

const symbols = [
  { Icon: Code2, top: "25%", left: "8%", size: 85 },
  { Icon: Braces, top: "18%", left: "85%", size: 75 },
  { Icon: Terminal, top: "65%", left: "5%", size: 55 },
  { Icon: Binary, top: "72%", left: "90%", size: 65 },
  { Icon: Command, top: "8%", left: "45%", size: 40 },
];

export default function AnimatedBackground() {
  return (
    <div className="sip-background" aria-hidden="true">
      <div className="sip-grid" />

      <div className="sip-glow sip-glow-one" />
      <div className="sip-glow sip-glow-two" />

      {symbols.map(({ Icon, top, left, size }, index) => (
        <motion.div
          key={index}
          className="sip-floating-symbol"
          style={{ top, left }}
          animate={{
            y: [0, -20, 0],
            rotate: [-10, 10, -10],
          }}
          transition={{
            duration: 6 + index,
            repeat: Infinity,
            ease: "easeInOut",
            delay: index * 0.5,
          }}
        >
          <Icon size={size} strokeWidth={1} />
        </motion.div>
      ))}
    </div>
  );
}
