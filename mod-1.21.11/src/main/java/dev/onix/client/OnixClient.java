package dev.onix.client;

import com.mojang.blaze3d.platform.InputConstants;
import dev.onix.client.config.CwtMode;
import dev.onix.client.util.ServerRules;
import dev.onix.client.config.LauncherInbox;
import dev.onix.client.config.OnixConfig;
import dev.onix.client.config.ProfileManager;
import dev.onix.client.cosmetics.Cosmetics;
import dev.onix.client.cosmetics.CosmeticsFeatureRenderer;
import dev.onix.client.module.impl.visual.OnixBadgeModule;
import dev.onix.client.network.OnixPresence;
import dev.onix.client.gui.Notifications;
import dev.onix.client.gui.OnixMenuScreen;
import dev.onix.client.gui.Theme;
import dev.onix.client.module.ModuleManager;
import dev.onix.client.util.CombatTracker;
import dev.onix.client.util.FrameStats;
import dev.onix.client.util.SessionTracker;
import dev.onix.client.util.TpsTracker;
import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientLifecycleEvents;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientTickEvents;
import net.fabricmc.fabric.api.client.keybinding.v1.KeyBindingHelper;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayConnectionEvents;
import net.fabricmc.fabric.api.client.rendering.v1.HudRenderCallback;
import net.fabricmc.fabric.api.client.rendering.v1.LivingEntityFeatureRendererRegistrationCallback;
import net.fabricmc.fabric.api.client.screen.v1.ScreenEvents;
import net.fabricmc.fabric.api.event.player.AttackEntityCallback;
import net.minecraft.client.KeyMapping;
import net.minecraft.client.Minecraft;
import net.minecraft.client.renderer.entity.player.AvatarRenderer;
import net.minecraft.world.InteractionResult;
import org.lwjgl.glfw.GLFW;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.util.Locale;

public class OnixClient implements ClientModInitializer {
    public static final String MOD_ID = "onix";
    public static final String NAME = "Onix Client";
    public static final String VERSION = net.fabricmc.loader.api.FabricLoader.getInstance().getModContainer("onix")
            .map(c -> c.getMetadata().getVersion().getFriendlyString()).orElse("dev");
    /**
     * The Onix server this build uses when the player has not set one (Settings → Onix Server):
     * badges, coins, the cosmetics shop and gifts. Put the address of your server (see /server) here.
     */
    public static final String DEFAULT_SERVER = "https://mconixclient.virtualchickenfr.workers.dev";
    public static final Logger LOGGER = LoggerFactory.getLogger(NAME);

    public static OnixConfig CONFIG;
    public static ModuleManager MODULES;
    public static ProfileManager PROFILES;

    public static final KeyMapping.Category KEY_CATEGORY = KeyMapping.Category.register(net.minecraft.resources.Identifier.fromNamespaceAndPath(MOD_ID, "main"));
    public static KeyMapping MENU_KEY;

    /** Effects that cost the most frames; switched off once on phones (they can be turned on again). */
    private static final String[] MOBILE_HEAVY = {"atmosphere", "customsky", "impactfx", "halo", "rainripples", "colorgrading",
            "trail", "jumpcircles", "handaura", "totemspirit", "framegraph", "shaders"};

    /** True when the game runs on Android through a PojavLauncher based launcher (it sets POJAV_* variables). */
    public static boolean isMobile() {
        return System.getenv("POJAV_RENDERER") != null || System.getenv("POJAV_NATIVEDIR") != null;
    }
    public static KeyMapping CWT_KEY;

    @Override
    public void onInitializeClient() {
        CONFIG = OnixConfig.load();
        // 1.1.10: rounder buttons everywhere once (they can pick Block again under Design)
        if (!CONFIG.roundSet.isOn()) {
            CONFIG.roundSet.set(true);
            if (CONFIG.buttonStyle.is("Block") || CONFIG.buttonStyle.is("Square")) CONFIG.buttonStyle.set("Rounded");
            CONFIG.save();
        }
        // 1.1.8: everyone gets the cinematic Onix main menu once (they can switch back under Design)
        if (!CONFIG.cinematicSet2.isOn()) {
            CONFIG.cinematicSet2.set(true);
            CONFIG.cinematicSet.set(true);
            CONFIG.customMainMenu.set(true);
            CONFIG.titleDesign.set("Cinematic");
            CONFIG.save();
        }
        // 1.1.28: themes, backgrounds and the Carbon menus made way for three designs (Water, Runner, Meadow) and one
        // fixed look; everyone starts on Water once (the launcher's Design setting picks another)
        if (!CONFIG.designSet.isOn()) {
            CONFIG.designSet.set(true);
            if (!CONFIG.menuDesign.is("Vanilla") && !CONFIG.menuDesign.is("Runner") && !CONFIG.menuDesign.is("Meadow")) CONFIG.menuDesign.set("Water");
            CONFIG.customMainMenu.set(true);
            CONFIG.titleDesign.set("Cinematic");
            CONFIG.lightMode.set(false);
            CONFIG.menuGlass.set(false);
            CONFIG.save();
        }
        // 1.1.16: right shift opens the clean Carbon style mod menu once (Classic and Bloom stay under Design)
        // (1.1.18 set the eDEX loading screen once; it is gone – a saved "eDEX" is not a mode any more and reads as Minimal)
        if (!CONFIG.cleanSet.isOn()) {
            CONFIG.cleanSet.set(true);
            CONFIG.menuStyle.set("Clean");
            CONFIG.save();
        }
        MODULES = new ModuleManager();
        MODULES.registerDefaults();
        PROFILES = new ProfileManager(MODULES, CONFIG);
        PROFILES.loadActive();
        // 1.1.13: the HUD switches to the smooth Onix font once (each element can go back to Minecraft's font)
        if (!CONFIG.fontSet.isOn()) {
            CONFIG.fontSet.set(true);
            for (var m : MODULES.all()) if (m instanceof dev.onix.client.module.HudModule hud) hud.useOnixFont();
            save();
        }
        // 1.1.21: everything round – no more square or block buttons, rounder HUD elements (once)
        if (!CONFIG.roundSet2.isOn()) {
            CONFIG.roundSet2.set(true);
            if (!CONFIG.buttonStyle.is("Pill")) CONFIG.buttonStyle.set("Rounded");
            for (var m : MODULES.all()) if (m instanceof dev.onix.client.module.HudModule hud) hud.useRoundCorners();
            save();
        }
        // on a phone (PojavLauncher / Zalith / the Onix Android app) everything goes to FPS once
        if (isMobile() && !CONFIG.mobileSet.isOn()) {
            CONFIG.mobileSet.set(true);
            var preset = MODULES.get(dev.onix.client.module.impl.performance.PerformancePresetModule.class);
            if (preset != null) {
                preset.useFastGraphics();
                preset.setEnabled(true);
            }
            for (String id : MOBILE_HEAVY) {
                var m = MODULES.get(id);
                if (m != null) m.setEnabled(false);
            }
            save();
        }
        var lyrics = MODULES.get(dev.onix.client.module.impl.hud.SongLyricsModule.class);
        if (lyrics != null) lyrics.followByDefault();
        Cosmetics.load();
        Theme.refresh();

        MENU_KEY = KeyBindingHelper.registerKeyBinding(new KeyMapping(
                "key.onix.menu", InputConstants.Type.KEYSYM, GLFW.GLFW_KEY_RIGHT_SHIFT, KEY_CATEGORY));
        CWT_KEY = KeyBindingHelper.registerKeyBinding(new KeyMapping(
                "key.onix.cwt", InputConstants.Type.KEYSYM, GLFW.GLFW_KEY_UNKNOWN, KEY_CATEGORY));

        ClientTickEvents.END_CLIENT_TICK.register(client -> {
            while (MENU_KEY.consumeClick()) {
                if (client.screen == null) client.setScreen(new OnixMenuScreen(null));
            }
            while (CWT_KEY.consumeClick()) CwtMode.toggle();
            // remember the server you play on for "Rejoin" on the title screen
            var server = client.getCurrentServer();
            if (client.level != null && server != null && !client.isLocalServer() && server.ip != null && !server.ip.isBlank()) {
                if (!server.ip.equals(CONFIG.lastServer.get()) || !server.name.equals(CONFIG.lastServerName.get())) {
                    CONFIG.lastServer.set(server.ip);
                    CONFIG.lastServerName.set(server.name == null ? "" : server.name);
                    CONFIG.save();
                }
            }
            LauncherInbox.tick();
            OnixBadgeModule badge = MODULES.get(OnixBadgeModule.class);
            boolean badgeOn = badge != null && badge.isEnabled();
            // others need to find you for your badge and for your name style and tag
            boolean looksOn = CONFIG.nameTagLooks.isOn();
            boolean share = badge != null && badge.sharing() && (badgeOn || looksOn);
            OnixPresence.tick(serverUrl(), share, badgeOn || looksOn, badge == null ? 15 : badge.lookupSeconds());
            if (CONFIG.socialOn.isOn() && !OnixPresence.server().isEmpty()) {
                dev.onix.client.social.Social.tick(client.screen instanceof OnixMenuScreen);
                dev.onix.client.social.Party.tick();
            }
            dev.onix.client.social.Social.tickShot();
            TpsTracker.tick();
            CombatTracker.tick(client);
            dev.onix.client.module.impl.pack.Events.tick();
            SessionTracker.tick(client);
            MODULES.tick();
            dev.onix.client.util.DevTest.tick(client);
        });

        HudRenderCallback.EVENT.register((context, tickCounter) -> {
            FrameStats.onFrame();
            dev.onix.client.util.PerfProbe.frame();
            MODULES.renderHud(context);
            if (Minecraft.getInstance().screen == null) Notifications.render(context);
        });

        // Notifications are also drawn on top of menus.
        ScreenEvents.AFTER_INIT.register((client, screen, w, h) -> {
            ScreenEvents.afterRender(screen).register((s, context, mouseX, mouseY, delta) -> Notifications.render(context));
            // Onix Client is closed: every main menu says where to go now
            if (screen instanceof net.minecraft.client.gui.screens.TitleScreen || screen instanceof dev.onix.client.gui.OnixTitleScreen) {
                ScreenEvents.afterRender(screen).register((s, context, mouseX, mouseY, delta) -> closedNotice(context, s.width));
            }
        });

        AttackEntityCallback.EVENT.register((player, world, hand, entity, hitResult) -> {
            if (world.isClientSide()) CombatTracker.onAttack(entity);
            return InteractionResult.PASS;
        });

        ClientPlayConnectionEvents.JOIN.register((handler, sender, client) -> client.execute(() -> {
            SessionTracker.onJoin();
            // a profile switch already checks the new profile against the server rules
            if (!switchProfileForServer(client)) ServerRules.onJoin(client);
        }));
        ClientPlayConnectionEvents.DISCONNECT.register((handler, client) -> client.execute(ServerRules::onLeave));

        LivingEntityFeatureRendererRegistrationCallback.EVENT.register((entityType, entityRenderer, helper, context) -> {
            if (entityRenderer instanceof AvatarRenderer<?> avatarRenderer) {
                @SuppressWarnings("unchecked")
                var parent = (net.minecraft.client.renderer.entity.RenderLayerParent<net.minecraft.client.renderer.entity.state.AvatarRenderState, net.minecraft.client.model.player.PlayerModel>) (Object) avatarRenderer;
                helper.register(new CosmeticsFeatureRenderer(parent));
                helper.register(new dev.onix.client.cosmetics.CapeRenderer(parent));
            }
        });

        // 3D cosmetic icons in menus are rendered into small textures (see CosmeticIcons)
        net.fabricmc.fabric.api.client.rendering.v1.SpecialGuiElementRegistry.register(
                context -> new dev.onix.client.cosmetics.CosmeticIcons.Renderer(context.vertexConsumers()));

        ClientLifecycleEvents.CLIENT_STOPPING.register(client -> {
            MODULES.shutdown();
            save();
        });

        LOGGER.info("{} {} ready – {} modules, profile '{}'", NAME, VERSION, MODULES.all().size(), CONFIG.activeProfile);
    }

    /** Loads the profile linked to the server you just joined. */
    /** Onix Client is closed: a line at the top of the main menu pointing to OneClient. */
    private static void closedNotice(net.minecraft.client.gui.GuiGraphics ctx, int width) {
        var font = Minecraft.getInstance().font;
        boolean de = CONFIG != null && "Deutsch".equals(CONFIG.language.get());
        String a = de ? "Onix Client ist eingestellt – wechsle zu OneClient" : "Onix Client is closed – switch to OneClient";
        String b = "polyfrost.org/projects/oneclient";
        int w = Math.max(font.width(a), font.width(b)) + 20;
        int x = (width - w) / 2;
        ctx.fill(x, 4, x + w, 31, 0xD0000000);
        ctx.drawCenteredString(font, a, width / 2, 8, 0xFFFF7A6B);
        ctx.drawCenteredString(font, b, width / 2, 19, 0xFFB4B4BC);
    }

    private static boolean switchProfileForServer(Minecraft client) {
        if (!CONFIG.autoSwitchProfiles.isOn() || client.getCurrentServer() == null) return false;
        String profile = CONFIG.serverProfiles.get(client.getCurrentServer().ip.toLowerCase(Locale.ROOT));
        if (profile != null && !profile.equals(PROFILES.active()) && PROFILES.list().contains(profile)) {
            PROFILES.switchTo(profile);
            Notifications.show("Profile switched", "Loaded \"" + profile + "\" for this server");
            return true;
        }
        return false;
    }

    /** Saves global settings and the active profile. */
    /** The Onix server to talk to: Settings → Onix Server, else the old Onix Badge setting, else DEFAULT_SERVER. */
    public static String serverUrl() {
        if (CONFIG != null && !CONFIG.onixServer.get().isBlank()) return CONFIG.onixServer.get().trim();
        OnixBadgeModule badge = MODULES == null ? null : MODULES.get(OnixBadgeModule.class);
        if (badge != null && !badge.legacyServer().isBlank()) return badge.legacyServer().trim();
        return DEFAULT_SERVER;
    }

    public static void save() {
        if (CONFIG != null) CONFIG.save();
        if (PROFILES != null) PROFILES.saveActive();
    }
}
