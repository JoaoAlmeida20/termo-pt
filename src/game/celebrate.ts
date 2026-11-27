import confetti from 'canvas-confetti'

export function celebrate() {
  confetti({
    particleCount: 150,
    spread: 90,
    origin: { y: 1.0 },
    angle: 90,
    startVelocity: 60,
  })
}
