import React, { useState } from 'react';
import {
  AppBar,
  Box,
  Button,
  Chip,
  CircularProgress,
  Collapse,
  Dialog,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  IconButton,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  TextField,
  Toolbar as MuiToolbar,
  Tooltip,
  Typography,
  useTheme,
} from '@mui/material';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import EditIcon from '@mui/icons-material/Edit';
import InputIcon from '@mui/icons-material/Input';
import DarkModeIcon from '@mui/icons-material/DarkMode';
import LightModeIcon from '@mui/icons-material/LightMode';
import KeyboardIcon from '@mui/icons-material/Keyboard';
import EqualizerIcon from '@mui/icons-material/Equalizer';
import { MONO_FONT } from '../theme';

const LANGUAGE_META = {
  java: { label: 'Java', badge: 'JVM', color: '#ea580c' },
  c: { label: 'C', badge: 'GCC', color: '#2563eb' },
  cpp: { label: 'C++', badge: 'C++17', color: '#7c3aed' },
  python: { label: 'Python', badge: '3.12', color: '#0d9488' },
};

const SHORTCUTS = [
  ['Ctrl + Enter', 'Chạy & trực quan hóa mã nguồn'],
  ['Space', 'Phát tự động / Tạm dừng'],
  ['← / →', 'Lùi / Tiến 1 bước'],
  ['Home / End', 'Nhảy về bước đầu / bước cuối'],
];

export default function Toolbar({
  languages,
  language,
  onLanguageChange,
  examples,
  selectedExampleId,
  onExampleChange,
  stdin,
  onStdinChange,
  onRun,
  running,
  isViewingTrace,
  onEditCode,
  themeMode,
  onToggleTheme,
}) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const [showStdin, setShowStdin] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);

  return (
    <Box>
      <AppBar
        position="static"
        color="default"
        elevation={0}
        sx={{
          bgcolor: isDark ? 'rgba(17, 24, 39, 0.88)' : 'rgba(255, 255, 255, 0.9)',
          backdropFilter: 'blur(12px)',
          borderBottom: '1px solid',
          borderColor: 'divider',
        }}
      >
        <MuiToolbar
          sx={{
            gap: 1.25,
            flexWrap: 'wrap',
            py: 1,
            minHeight: '62px !important',
          }}
        >
          <Stack direction="row" spacing={1.25} alignItems="center" sx={{ mr: 1 }}>
            <Box
              sx={{
                width: 34,
                height: 34,
                borderRadius: '10px',
                background: 'linear-gradient(135deg, #4f46e5 0%, #06b6d4 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#ffffff',
                boxShadow: '0 4px 12px rgba(79, 70, 229, 0.35)',
              }}
            >
              <EqualizerIcon sx={{ fontSize: 20 }} />
            </Box>
            <Box>
              <Typography
                variant="h6"
                sx={{
                  fontWeight: 800,
                  fontSize: '1.02rem',
                  lineHeight: 1.15,
                  background: isDark
                    ? 'linear-gradient(90deg, #e0e7ff 0%, #67e8f9 100%)'
                    : 'linear-gradient(90deg, #312e81 0%, #2563eb 100%)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                }}
              >
                Trực quan hóa thuật toán
              </Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.68rem', display: 'block' }}>
                Java · C · C++ · Python
              </Typography>
            </Box>
          </Stack>

          <FormControl size="small" sx={{ minWidth: 130 }}>
            <InputLabel id="lang-select-label">Ngôn ngữ</InputLabel>
            <Select
              labelId="lang-select-label"
              value={language}
              label="Ngôn ngữ"
              onChange={(e) => onLanguageChange(e.target.value)}
              disabled={running}
            >
              {languages.map((lang) => {
                const meta = LANGUAGE_META[lang] || { label: lang, badge: '', color: '#64748b' };
                return (
                  <MenuItem key={lang} value={lang}>
                    <Stack direction="row" spacing={1} alignItems="center" justifyContent="space-between" sx={{ width: '100%' }}>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {meta.label}
                      </Typography>
                      {meta.badge && (
                        <Chip
                          size="small"
                          label={meta.badge}
                          sx={{
                            height: 18,
                            fontSize: '0.64rem',
                            fontFamily: MONO_FONT,
                            bgcolor: `${meta.color}1a`,
                            color: meta.color,
                          }}
                        />
                      )}
                    </Stack>
                  </MenuItem>
                );
              })}
            </Select>
          </FormControl>

          <FormControl size="small" sx={{ minWidth: 250, maxWidth: 340, flexGrow: { xs: 1, md: 0 } }}>
            <InputLabel id="example-select-label">Ví dụ mẫu</InputLabel>
            <Select
              labelId="example-select-label"
              value={selectedExampleId}
              label="Ví dụ mẫu"
              onChange={(e) => onExampleChange(e.target.value)}
              disabled={running || examples.length === 0}
            >
              {examples.length === 0 && (
                <MenuItem value="" disabled>
                  Chưa có ví dụ cho ngôn ngữ này
                </MenuItem>
              )}
              {examples.map((ex) => (
                <MenuItem key={ex.id} value={ex.id}>
                  <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 0 }}>
                    {ex.category && (
                      <Chip
                        size="small"
                        label={ex.category}
                        variant="outlined"
                        sx={{ height: 20, fontSize: '0.68rem', flexShrink: 0 }}
                      />
                    )}
                    <Typography variant="body2" noWrap>
                      {ex.name}
                    </Typography>
                  </Stack>
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <Button
            variant={showStdin ? 'contained' : 'outlined'}
            color="secondary"
            size="small"
            startIcon={<InputIcon />}
            onClick={() => setShowStdin((v) => !v)}
          >
            Đầu vào (stdin)
          </Button>

          <Box sx={{ flexGrow: 1 }} />

          <Tooltip title="Phím tắt">
            <IconButton size="small" onClick={() => setShowShortcuts(true)} aria-label="Phím tắt">
              <KeyboardIcon fontSize="small" />
            </IconButton>
          </Tooltip>

          <Tooltip title={isDark ? 'Chuyển sang giao diện Sáng' : 'Chuyển sang giao diện Tối'}>
            <IconButton
              size="small"
              onClick={onToggleTheme}
              aria-label="Đổi giao diện Sáng Tối"
              sx={{
                border: '1px solid',
                borderColor: 'divider',
                borderRadius: '10px',
              }}
            >
              {isDark ? <LightModeIcon fontSize="small" sx={{ color: '#fbbf24' }} /> : <DarkModeIcon fontSize="small" />}
            </IconButton>
          </Tooltip>

          {isViewingTrace && (
            <Button
              variant="outlined"
              size="small"
              startIcon={<EditIcon />}
              onClick={onEditCode}
              disabled={running}
            >
              Sửa mã nguồn
            </Button>
          )}

          <Button
            variant="contained"
            startIcon={running ? <CircularProgress size={16} color="inherit" /> : <PlayArrowIcon />}
            onClick={onRun}
            disabled={running}
            sx={{
              fontWeight: 700,
              px: 2.5,
              background: 'linear-gradient(135deg, #4f46e5 0%, #2563eb 100%)',
              boxShadow: '0 4px 14px rgba(79, 70, 229, 0.38)',
              '&:hover': {
                background: 'linear-gradient(135deg, #4338ca 0%, #1d4ed8 100%)',
                boxShadow: '0 6px 18px rgba(79, 70, 229, 0.45)',
              },
            }}
          >
            {running ? 'Đang chạy...' : 'Chạy'}
          </Button>
        </MuiToolbar>
      </AppBar>

      <Collapse in={showStdin}>
        <Paper
          square
          elevation={0}
          sx={{
            px: 2,
            py: 1.5,
            borderBottom: '1px solid',
            borderColor: 'divider',
            bgcolor: isDark ? '#0f172a' : '#f8fafc',
          }}
        >
          <TextField
            label="Dữ liệu đầu vào chuẩn (stdin)"
            placeholder="Nhập dữ liệu stdin (nếu chương trình đọc từ bàn phím)..."
            multiline
            minRows={2}
            maxRows={5}
            fullWidth
            size="small"
            value={stdin}
            onChange={(e) => onStdinChange(e.target.value)}
            InputProps={{
              sx: { fontFamily: MONO_FONT, fontSize: '0.86rem', bgcolor: 'background.paper' },
            }}
          />
        </Paper>
      </Collapse>

      <Dialog open={showShortcuts} onClose={() => setShowShortcuts(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700, pb: 1 }}>Phím tắt điều khiển</DialogTitle>
        <Divider />
        <DialogContent>
          <Stack spacing={1.25}>
            {SHORTCUTS.map(([keys, desc]) => (
              <Stack key={keys} direction="row" justifyContent="space-between" alignItems="center" spacing={2}>
                <Typography variant="body2" color="text.secondary">
                  {desc}
                </Typography>
                <Chip
                  size="small"
                  label={keys}
                  sx={{ fontFamily: MONO_FONT, fontWeight: 700, fontSize: '0.75rem' }}
                />
              </Stack>
            ))}
          </Stack>
        </DialogContent>
      </Dialog>
    </Box>
  );
}
