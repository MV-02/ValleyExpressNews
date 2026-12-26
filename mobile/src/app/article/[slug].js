import { useEffect, useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { VideoView, useVideoPlayer } from "expo-video";
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { fetchNewsFeed, findCachedArticle, formatDate } from "../../newsFeed";

function NewsVideo({ source }) {
  const player = useVideoPlayer(source);
  return (
    <VideoView
      player={player}
      nativeControls
      contentFit="contain"
      fullscreenOptions={{ enable: true }}
      style={styles.video}
    />
  );
}

export default function ArticleScreen() {
  const { slug: routeSlug } = useLocalSearchParams();
  const slug = Array.isArray(routeSlug) ? routeSlug[0] : routeSlug || "";
  const router = useRouter();
  const [screenState, setScreenState] = useState(() => ({
    slug,
    article: findCachedArticle(slug),
    loading: Boolean(slug) && !findCachedArticle(slug),
    error: ""
  }));
  const article = screenState.slug === slug ? screenState.article : findCachedArticle(slug);
  const loading = screenState.slug === slug
    ? screenState.loading
    : Boolean(slug) && !article;
  const error = screenState.slug === slug
    ? screenState.error
    : !slug
      ? "This story is not available in the current news feed."
      : "";

  useEffect(() => {
    if (!slug || article) return undefined;
    let active = true;
    fetchNewsFeed().then((articles) => {
      if (!active) return;
      const match = articles.find((item) => item.slug === slug) || null;
      setScreenState({
        slug,
        article: match,
        loading: false,
        error: match ? "" : "This story is not available in the current news feed."
      });
    }).catch((requestError) => {
      if (!active) return;
      setScreenState({
        slug,
        article: null,
        loading: false,
        error: requestError.message || "Could not load this story."
      });
    });
    return () => {
      active = false;
    };
  }, [article, slug]);

  function goBack() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/");
    }
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      <View style={styles.header}>
        <Text style={styles.brand}>VALLEY EXPRESS NEWS</Text>
        <Text style={styles.edition}>LOCAL NEWS · LATEST STORIES</Text>
      </View>
      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color="#9d2529" />
          <Text style={styles.message}>Loading story…</Text>
        </View>
      ) : error ? (
        <View style={styles.centered}>
          <Text style={styles.error}>{error}</Text>
          <Pressable onPress={goBack} style={styles.retryButton} accessibilityRole="button">
            <Text style={styles.retryText}>Back to news</Text>
          </Pressable>
        </View>
      ) : article ? (
        <ScrollView contentContainerStyle={styles.detailContent}>
          <Pressable onPress={goBack} accessibilityRole="button">
            <Text style={styles.backLink}>← All news</Text>
          </Pressable>
          {article.mediaUrl && article.mediaType === "video" ? (
            <NewsVideo source={{ uri: article.mediaUrl }} />
          ) : article.mediaUrl ? (
            <Image source={{ uri: article.mediaUrl }} style={styles.detailImage} resizeMode="cover" />
          ) : null}
          <Text style={styles.category}>{article.category || "News"}</Text>
          <Text style={styles.detailTitle}>{article.title}</Text>
          <Text style={styles.summary}>{article.summary}</Text>
          {article.author ? <Text style={styles.date}>By {article.author}</Text> : null}
          <Text style={styles.date}>{formatDate(article.publishedAt)}</Text>
          <Text style={styles.content}>{article.content}</Text>
        </ScrollView>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#f7f4ed"
  },
  header: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#cfc8ba"
  },
  brand: {
    color: "#181816",
    fontSize: 20,
    fontWeight: "900",
    letterSpacing: 1.1
  },
  edition: {
    marginTop: 4,
    color: "#68645d",
    fontSize: 10,
    letterSpacing: 1.2
  },
  detailContent: {
    padding: 20,
    paddingBottom: 36
  },
  backLink: {
    marginBottom: 18,
    color: "#9d2529",
    fontSize: 15,
    fontWeight: "700"
  },
  detailImage: {
    width: "100%",
    height: 230,
    marginBottom: 18,
    borderRadius: 6,
    backgroundColor: "#e8e4dc"
  },
  video: {
    width: "100%",
    height: 230,
    marginBottom: 18,
    backgroundColor: "#181816"
  },
  category: {
    marginBottom: 6,
    color: "#9d2529",
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1,
    textTransform: "uppercase"
  },
  detailTitle: {
    marginBottom: 10,
    color: "#181816",
    fontSize: 28,
    fontWeight: "900",
    lineHeight: 34
  },
  summary: {
    marginBottom: 12,
    color: "#4b4944",
    fontSize: 17,
    fontStyle: "italic",
    lineHeight: 24
  },
  date: {
    marginTop: 10,
    color: "#77736d",
    fontSize: 11
  },
  content: {
    marginTop: 18,
    color: "#24231f",
    fontSize: 16,
    lineHeight: 26
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 12
  },
  message: {
    color: "#68645d",
    textAlign: "center",
    fontSize: 14
  },
  error: {
    color: "#9d2529",
    textAlign: "center",
    fontWeight: "700"
  },
  retryButton: {
    marginTop: 4,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 5,
    backgroundColor: "#181816"
  },
  retryText: {
    color: "#fff",
    fontWeight: "700"
  }
});
