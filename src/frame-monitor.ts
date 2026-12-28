export class FrameMonitor {
  private lastFrame: number | undefined;
  private frameTimes: number[] = [];
  private drawTimes: number[] = [];

  // Report after 300 measured frame intervals.
  private readonly sampleLimit = 300;

  // Clear measurements when gameplay is interrupted.
reset(): void {
  this.lastFrame = undefined;
  this.frameTimes.length = 0;
  this.drawTimes.length = 0;
}

  record(time: number, drawDuration: number): void {
    const previousFrame = this.lastFrame;
    this.lastFrame = time;

    // The first frame has no previous timestamp.
    if (previousFrame === undefined) return;

    const frameTime = time - previousFrame;

    if (!Number.isFinite(frameTime) || frameTime <= 0) {
      this.reset();
      return;
    }

    this.frameTimes.push(frameTime);
    this.drawTimes.push(drawDuration);

    if (this.frameTimes.length >= this.sampleLimit) {
        this.report();

        // Reuse arrays for the next measurement window.
        this.frameTimes.length = 0;
        this.drawTimes.length = 0;
    }
  }

  private report(): void {
    const count = this.frameTimes.length;

    const totalTime = this.frameTimes.reduce(
      (sum, time) => sum + time, 0
    );

    const average = totalTime / count;

    // Calculate the 99th percentile.
    const sorted = [...this.frameTimes].sort((a, b) => a - b);
    const p99 = sorted[Math.ceil(count * 0.99) - 1];

    const averageDraw = this.drawTimes.reduce(
      (sum, time) => sum + time, 0
    ) / count;

    console.table({
      FPS: Number((1000 / average).toFixed(2)),
      AverageFrameMs: Number(average.toFixed(3)),
      P99FrameMs: Number(p99.toFixed(3)),
      MaxFrameMs: Number(sorted[count - 1].toFixed(3)),
      AverageDrawMs: Number(averageDraw.toFixed(3)),
      Samples: count
    });
  }
}