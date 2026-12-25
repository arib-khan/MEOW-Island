import React from 'react';
import {
  House, AlarmClock, Bell, Hourglass, Heart, Bluetooth, Leaf, Settings, ChevronRight, ChevronLeft, Play, Pause, Square, SkipForward, SkipBack, Music, Smartphone,
  Layers, LayoutGrid, Brush, ChartColumn, Info, Search, Check, Plus, Minus, X, Pencil, Trash2, RefreshCw, Unlink, Clock, Footprints, Image, Target, Droplets, Shield, Wifi,
  Timer, Cat, Flame, TriangleAlert, Lock, Film, SlidersHorizontal, Coffee, Moon, Eye, ShieldOff, Bug, FileText, Ban, ListChecks, StickyNote, CircleCheck, Zap, Battery, Sparkles, Radio, Link, MessageCircle, SendHorizontal, Phone,
} from 'lucide-react-native';
import { useTheme } from '../theme/theme';

const MAP = {
  home: House, reminders: AlarmClock, bell: Bell, hourglass: Hourglass, heart: Heart, bluetooth: Bluetooth, leaf: Leaf, settings: Settings, right: ChevronRight, left: ChevronLeft,
  play: Play, pause: Pause, stop: Square, next: SkipForward, prev: SkipBack, music: Music, phone: Smartphone, layers: Layers, grid: LayoutGrid, brush: Brush, chart: ChartColumn,
  info: Info, search: Search, check: Check, plus: Plus, minus: Minus, close: X, edit: Pencil, trash: Trash2, refresh: RefreshCw, unlink: Unlink, clock: Clock, steps: Footprints,
  image: Image, target: Target, water: Droplets, shield: Shield, wifi: Wifi, timer: Timer, cat: Cat, flame: Flame, warn: TriangleAlert, lock: Lock, film: Film, sliders: SlidersHorizontal,
  coffee: Coffee, moon: Moon, eye: Eye, shieldOff: ShieldOff, bug: Bug, file: FileText, ban: Ban, tasks: ListChecks, note: StickyNote, done: CircleCheck, zap: Zap, battery: Battery,
  sparkles: Sparkles, radio: Radio, link: Link, message: MessageCircle, send: SendHorizontal, call: Phone,
} as const;
export type IconName = keyof typeof MAP;

export function Icon({ name, size = 20, color, strokeWidth = 2 }: { name: IconName; size?: number; color?: string; strokeWidth?: number }) {
  const { colors } = useTheme(); color = color ?? colors.text;
  const C = MAP[name];
  return <C size={size} color={color} strokeWidth={strokeWidth} />;
}
