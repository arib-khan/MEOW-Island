import React from 'react';
import { useWellbeing } from '../../wellbeing';
import { GlassCard, StepperRow, T } from '../../components';
import { WbPage } from './shared';

export default function Goal() {
  const { shorts, setShorts } = useWellbeing();
  return (
    <WbPage title="Daily goal" subtitle="A gentle cap for Reels and Shorts">
      <GlassCard>
        <StepperRow label="Reels + Shorts goal (0 = off)" value={shorts.goal.daily} min={0} max={1000} step={5} onChange={(v) => setShorts({ ...shorts, goal: { ...shorts.goal, daily: v } })} />
        {shorts.goal.daily > 0 && <StepperRow label="Gentle reminder every" value={shorts.goal.remindEvery} min={0} max={200} step={5} unit={shorts.goal.remindEvery ? ' more' : ' (off)'} onChange={(v) => setShorts({ ...shorts, goal: { ...shorts.goal, remindEvery: v } })} />}
        <T.Caption>Reminders appear on the Meow Island pill, once when you reach the goal and then at the interval you choose.</T.Caption>
      </GlassCard>
    </WbPage>
  );
}
