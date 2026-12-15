import React from 'react';
import {
  Box,
  Chip,
  FormControl,
  FormControlLabel,
  IconButton,
  MenuItem,
  Paper,
  Select,
  Slider,
  Stack,
  Switch,
  Tooltip,
  Typography,
  useTheme,
} from '@mui/material';
import SkipPreviousIcon from '@mui/icons-material/SkipPrevious';
import NavigateBeforeIcon from '@mui/icons-material/NavigateBefore';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import PauseIcon from '@mui/icons-material/Pause';
import NavigateNextIcon from '@mui/icons-material/NavigateNext';
import SkipNextIcon from '@mui/icons-material/SkipNext';
import { MONO_FONT } from '../theme';

const EVENT_LABELS = {
  step: { label: 'Thực thi', color: 'default' },
  call: { label: 'Gọi hàm', color: 'primary' },
  return: { label: 'Trả về', color: 'success' },
  exception: { label: 'Ngoại lệ', color: 'error' },
};

const MARKER_COLORS = {
  swap: '#8b5cf6',
  call: '#3b82f6',
  exception: '#ef4444',
};

const SPEEDS = [0.25, 0.5, 1, 2, 4];

export default function PlaybackControls({
  stepIndex,
  totalSteps,
  rawTotalSteps = 0,
  markers = [],
  currentEvent,
  isPlaying,
  speed,
  onSpeedChange,
  animationsEnabled,
  onToggleAnimations,
  importantOnly,
  onToggleImportantOnly,
  onFirst,
  onPrev,
  onTogglePlay,
  onNext,
  onLast,
  onSeek,
}) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const disabled = totalSteps <= 0;
  const atStart = disabled || stepIndex <= 0;
  const atEnd = disabled || stepIndex >= totalSteps - 1;
  const eventInfo = EVENT_LABELS[currentEvent] || null;

  return (
    <Paper
      square
      elevation={0}
      sx={{
        px: 2,
        py: 1,
        borderTop: '1px solid',
        borderColor: 'divider',
        bgcolor: isDark ? 'rgba(17, 24, 39, 0.92)' : 'rgba(255, 255, 255, 0.94)',
        backdropFilter: 'blur(12px)',
      }}
    >
      <Stack
        direction={{ xs: 'column', md: 'row' }}
        spacing={1.25}
        alignItems="center"
      >
        <Stack direction="row" spacing={0.5} alignItems="center">
          <Tooltip title="Về bước đầu (Home)">
            <span>
              <IconButton size="small" onClick={onFirst} disabled={atStart}>
                <SkipPreviousIcon />
              </IconButton>
            </span>
          </Tooltip>
          <Tooltip title="Bước trước (←)">
            <span>
              <IconButton size="small" onClick={onPrev} disabled={atStart}>
                <NavigateBeforeIcon />
              </IconButton>
            </span>
          </Tooltip>
          <Tooltip title={isPlaying ? 'Tạm dừng (Space)' : 'Phát tự động (Space)'}>
            <span>
              <IconButton
                onClick={onTogglePlay}
                disabled={totalSteps <= 1}
                sx={{
                  background:
                    totalSteps <= 1
                      ? undefined
                      : 'linear-gradient(135deg, #4f46e5 0%, #2563eb 100%)',
                  color: '#fff',
                  boxShadow: totalSteps <= 1 ? 'none' : '0 4px 12px rgba(79, 70, 229, 0.36)',
                  '&:hover': {
                    background: 'linear-gradient(135deg, #4338ca 0%, #1d4ed8 100%)',
                  },
                  '&.Mui-disabled': { bgcolor: 'action.disabledBackground', color: 'action.disabled' },
                }}
              >
                {isPlaying ? <PauseIcon /> : <PlayArrowIcon />}
              </IconButton>
            </span>
          </Tooltip>
          <Tooltip title="Bước tiếp (→)">
            <span>
              <IconButton size="small" onClick={onNext} disabled={atEnd}>
                <NavigateNextIcon />
              </IconButton>
            </span>
          </Tooltip>
          <Tooltip title="Đến bước cuối (End)">
            <span>
              <IconButton size="small" onClick={onLast} disabled={atEnd}>
                <SkipNextIcon />
              </IconButton>
            </span>
          </Tooltip>
        </Stack>

        <Box sx={{ flexGrow: 1, width: '100%', px: 1.25, position: 'relative' }}>
          <Slider
            size="small"
            min={0}
            max={Math.max(0, totalSteps - 1)}
            value={disabled ? 0 : stepIndex}
            disabled={totalSteps <= 1}
            onChange={(_, val) => onSeek(Array.isArray(val) ? val[0] : val)}
            valueLabelDisplay="auto"
            valueLabelFormat={(v) => `Bước ${v + 1}`}
            sx={{ py: 1 }}
          />
          {markers.length > 0 && totalSteps > 1 && (
            <Box
              sx={{
                position: 'absolute',
                left: 10,
                right: 10,
                bottom: 0,
                height: 4,
                pointerEvents: 'none',
              }}
            >
              {markers.map((m, idx) => (
                <Box
                  key={`${m.index}-${idx}`}
                  sx={{
                    position: 'absolute',
                    left: `${(m.ratio * 100).toFixed(2)}%`,
                    width: 3,
                    height: 4,
                    borderRadius: 1,
                    bgcolor: MARKER_COLORS[m.kind] || '#64748b',
                    opacity: 0.72,
                    transform: 'translateX(-50%)',
                  }}
                />
              ))}
            </Box>
          )}
        </Box>

        <Stack direction="row" spacing={1.25} alignItems="center" flexWrap="wrap" sx={{ flexShrink: 0 }}>
          {eventInfo && (
            <Chip
              size="small"
              label={eventInfo.label}
              color={eventInfo.color}
              variant="outlined"
            />
          )}

          <Typography
            variant="body2"
            sx={{ fontWeight: 700, fontFamily: MONO_FONT, minWidth: 108, textAlign: 'center', fontSize: '0.82rem' }}
            title={
              importantOnly && rawTotalSteps > totalSteps
                ? `Đã lọc còn ${totalSteps}/${rawTotalSteps} bước`
                : undefined
            }
          >
            {disabled ? 'Bước 0 / 0' : `Bước ${stepIndex + 1} / ${totalSteps}`}
          </Typography>

          <FormControl size="small" sx={{ minWidth: 74 }}>
            <Select
              value={speed}
              onChange={(e) => onSpeedChange(Number(e.target.value))}
              aria-label="Tốc độ"
              sx={{ fontFamily: MONO_FONT, fontWeight: 600, fontSize: '0.82rem' }}
            >
              {SPEEDS.map((s) => (
                <MenuItem key={s} value={s} sx={{ fontFamily: MONO_FONT }}>
                  {s}x
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <Tooltip title="Bỏ qua các bước không thay đổi dữ liệu biến hoặc đầu ra">
            <FormControlLabel
              sx={{ m: 0 }}
              control={
                <Switch
                  size="small"
                  checked={importantOnly}
                  onChange={(e) => onToggleImportantOnly(e.target.checked)}
                />
              }
              label={
                <Typography variant="caption" sx={{ fontWeight: 600 }}>
                  Bước chính
                </Typography>
              }
            />
          </Tooltip>

          <Tooltip title="Bật hoặc tắt chuyển động trực quan">
            <FormControlLabel
              sx={{ m: 0 }}
              control={
                <Switch
                  size="small"
                  checked={animationsEnabled}
                  onChange={(e) => onToggleAnimations(e.target.checked)}
                />
              }
              label={
                <Typography variant="caption" sx={{ fontWeight: 600 }}>
                  Hiệu ứng
                </Typography>
              }
            />
          </Tooltip>
        </Stack>
      </Stack>
    </Paper>
  );
}
