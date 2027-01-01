package api

import (
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"time"

	"github.com/Hunntervpn/Hunnter_Spoofing/panel/internal/db"
	"github.com/gin-gonic/gin"
)

const CurrentPanelVersion = "v1.0.5"
const GitHubRepo = "Hunntervpn/Hunnter_Spoofing"

func getDataDir() string {
	if d := os.Getenv("SPOOF_DATA_DIR"); d != "" {
		return d
	}
	return "/etc/spoof-panel"
}

func (s *Server) getSetting(key string) string {
	var st db.Setting
	if err := s.db.Where("key = ?", key).First(&st).Error; err == nil {
		return st.Value
	}
	return ""
}

func (s *Server) setSetting(key, val string) {
	var st db.Setting
	if err := s.db.Where("key = ?", key).First(&st).Error; err == nil {
		st.Value = val
		s.db.Save(&st)
	} else {
		s.db.Create(&db.Setting{Key: key, Value: val})
	}
}

func (s *Server) handleGetPanelSettings(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{
		"version":     CurrentPanelVersion,
		"domain":      s.getSetting("panel_domain"),
		"ssl_cert":    s.getSetting("ssl_cert"),
		"ssl_key":     s.getSetting("ssl_key"),
		"web_path":    s.getSetting("web_path"),
		"panel_port":  s.getSetting("panel_port"),
		"https_ready": s.getSetting("ssl_cert") != "" && s.getSetting("ssl_key") != "",
	})
}

func (s *Server) handleSavePanelSettings(c *gin.Context) {
	var req struct {
		Domain     string `json:"domain"`
		SSLCert    string `json:"ssl_cert"`
		SSLKey     string `json:"ssl_key"`
		SSLCertPEM string `json:"ssl_cert_pem"`
		SSLKeyPEM  string `json:"ssl_key_pem"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid payload"})
		return
	}

	dataDir := getDataDir()
	sslDir := filepath.Join(dataDir, "ssl")
	os.MkdirAll(sslDir, 0700)

	certPath := strings.TrimSpace(req.SSLCert)
	keyPath := strings.TrimSpace(req.SSLKey)

	if strings.TrimSpace(req.SSLCertPEM) != "" {
		certPath = filepath.Join(sslDir, "cert.pem")
		if err := os.WriteFile(certPath, []byte(strings.TrimSpace(req.SSLCertPEM)+"\n"), 0644); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to write cert.pem"})
			return
		}
	}
	if strings.TrimSpace(req.SSLKeyPEM) != "" {
		keyPath = filepath.Join(sslDir, "key.pem")
		if err := os.WriteFile(keyPath, []byte(strings.TrimSpace(req.SSLKeyPEM)+"\n"), 0600); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to write key.pem"})
			return
		}
	}

	s.setSetting("panel_domain", strings.TrimSpace(req.Domain))
	s.setSetting("ssl_cert", certPath)
	s.setSetting("ssl_key", keyPath)

	c.JSON(http.StatusOK, gin.H{
		"message": "Settings saved! Restart panel service to apply HTTPS.",
		"domain":  strings.TrimSpace(req.Domain),
		"ssl_cert": certPath,
		"ssl_key":  keyPath,
	})
}

func (s *Server) handleBackupDB(c *gin.Context) {
	dbPath := filepath.Join(getDataDir(), "panel.db")
	if _, err := os.Stat(dbPath); err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "database not found"})
		return
	}
	c.Header("Content-Disposition", fmt.Sprintf("attachment; filename=hunnter-spoof-backup-%s.db", time.Now().Format("20060102-150405")))
	c.File(dbPath)
}

func (s *Server) handleRestoreDB(c *gin.Context) {
	file, err := c.FormFile("file")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "backup .db file required"})
		return
	}
	dbPath := filepath.Join(getDataDir(), "panel.db")
	tmpPath := dbPath + ".restore.tmp"
	if err := c.SaveUploadedFile(file, tmpPath); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to save uploaded backup"})
		return
	}
	// Verify SQLite header ("SQLite format 3\x00")
	f, err := os.Open(tmpPath)
	if err != nil {
		os.Remove(tmpPath)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "cannot read uploaded file"})
		return
	}
	hdr := make([]byte, 16)
	_, _ = f.Read(hdr)
	f.Close()
	if !strings.HasPrefix(string(hdr), "SQLite format 3") {
		os.Remove(tmpPath)
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid SQLite database backup file"})
		return
	}

	_ = os.Rename(dbPath, dbPath+".bak")
	if err := os.Rename(tmpPath, dbPath); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to replace database"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Backup restored! Restarting panel..."})
	go func() {
		time.Sleep(1 * time.Second)
		_ = exec.Command("systemctl", "restart", "hunnter-spoof-panel").Run()
	}()
}

func (s *Server) handleCheckUpdate(c *gin.Context) {
	client := &http.Client{Timeout: 8 * time.Second}
	req, _ := http.NewRequest("GET", fmt.Sprintf("https://api.github.com/repos/%s/releases/latest", GitHubRepo), nil)
	req.Header.Set("User-Agent", "Hunnter-Spoofing-Panel")
	resp, err := client.Do(req)
	if err != nil {
		c.JSON(http.StatusOK, gin.H{
			"current":          CurrentPanelVersion,
			"latest":           CurrentPanelVersion,
			"update_available": false,
			"error":            err.Error(),
		})
		return
	}
	defer resp.Body.Close()
	var rel struct {
		TagName string `json:"tag_name"`
		HTMLURL string `json:"html_url"`
		Body    string `json:"body"`
	}
	_ = json.NewDecoder(resp.Body).Decode(&rel)
	latest := rel.TagName
	if latest == "" {
		latest = CurrentPanelVersion
	}
	c.JSON(http.StatusOK, gin.H{
		"current":          CurrentPanelVersion,
		"latest":           latest,
		"update_available": latest != CurrentPanelVersion,
		"release_url":      rel.HTMLURL,
		"notes":            rel.Body,
	})
}

func (s *Server) handleApplyUpdate(c *gin.Context) {
	arch := runtime.GOARCH
	if arch != "amd64" && arch != "arm64" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "unsupported arch: " + arch})
		return
	}

	client := &http.Client{Timeout: 60 * time.Second}
	url := fmt.Sprintf("https://github.com/%s/releases/latest/download/spoof-panel-linux-%s", GitHubRepo, arch)
	resp, err := client.Get(url)
	if err != nil || resp.StatusCode != 200 {
		c.JSON(http.StatusBadGateway, gin.H{"error": "failed to download latest release from GitHub"})
		return
	}
	defer resp.Body.Close()

	exePath, err := os.Executable()
	if err != nil {
		exePath = "/usr/local/bin/spoof-panel"
	}
	tmpPath := exePath + ".update.tmp"
	out, err := os.OpenFile(tmpPath, os.O_CREATE|os.O_WRONLY|os.O_TRUNC, 0755)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to create temp binary"})
		return
	}
	if _, err := io.Copy(out, resp.Body); err != nil {
		out.Close()
		os.Remove(tmpPath)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "download interrupted"})
		return
	}
	out.Close()

	if err := os.Rename(tmpPath, exePath); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to replace panel binary"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Updated successfully! Restarting panel..."})
	go func() {
		time.Sleep(1 * time.Second)
		_ = exec.Command("systemctl", "restart", "hunnter-spoof-panel").Run()
	}()
}

func (s *Server) handleGetTelegram(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{
		"bot_token":      s.getSetting("tg_bot_token"),
		"chat_id":        s.getSetting("tg_chat_id"),
		"channel":        s.getSetting("tg_channel"),
		"alerts_enabled": s.getSetting("tg_alerts_enabled") == "true",
	})
}

func (s *Server) handleSaveTelegram(c *gin.Context) {
	var req struct {
		BotToken      string `json:"bot_token"`
		ChatID        string `json:"chat_id"`
		Channel       string `json:"channel"`
		AlertsEnabled bool   `json:"alerts_enabled"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid payload"})
		return
	}
	s.setSetting("tg_bot_token", strings.TrimSpace(req.BotToken))
	s.setSetting("tg_chat_id", strings.TrimSpace(req.ChatID))
	s.setSetting("tg_channel", strings.TrimSpace(req.Channel))
	if req.AlertsEnabled {
		s.setSetting("tg_alerts_enabled", "true")
	} else {
		s.setSetting("tg_alerts_enabled", "false")
	}
	c.JSON(http.StatusOK, gin.H{"message": "Telegram Bot settings saved!"})
}

func (s *Server) handleTestTelegram(c *gin.Context) {
	token := s.getSetting("tg_bot_token")
	chatID := s.getSetting("tg_chat_id")
	if token == "" || chatID == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Save Bot Token and Chat ID first"})
		return
	}
	payload := fmt.Sprintf(`{"chat_id":"%s","text":"🛡️ Hunnter Spoofing %s\n✅ Telegram alerts connected successfully!"}`, chatID, CurrentPanelVersion)
	client := &http.Client{Timeout: 8 * time.Second}
	resp, err := client.Post(fmt.Sprintf("https://api.telegram.org/bot%s/sendMessage", token), "application/json", strings.NewReader(payload))
	if err != nil {
		c.JSON(http.StatusBadGateway, gin.H{"error": "Telegram API unreachable: " + err.Error()})
		return
	}
	defer resp.Body.Close()
	if resp.StatusCode != 200 {
		c.JSON(http.StatusBadRequest, gin.H{"error": fmt.Sprintf("Telegram API returned HTTP %d (check token/chat_id)", resp.StatusCode)})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Test alert sent to Telegram!"})
}
