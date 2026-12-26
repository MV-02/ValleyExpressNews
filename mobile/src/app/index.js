import { useCallback, useEffect, useState } from "react";
import { router } from "expo-router";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  Share,
  StyleSheet,
  Text,
  View,
  useWindowDimensions
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { fetchNewsFeed, formatDate } from "../newsFeed";

function StoryCard({ article, index, total, height, onOpen, onShare }) {
  const hasImage = article.mediaUrl && article.mediaType === "image";
  const isVideo = article.mediaType === "video";

  return (
    <View style={[styles.storyPage, { height }]}>
      <View style={styles.storyCard}>
        {hasImage ? (
          <Image
            source={{ uri: article.mediaUrl }}
            style={styles.heroImage}
            resizeMode="cover"
          />
        ) : (
          <View style={[styles.heroPlaceholder, isVideo && styles.videoPlaceholder]}>
            <Text style={styles.heroEyebrow}>{isVideo ? "WATCH THE STORY" : "VALLEY EXPRESS NEWS"}</Text>
            <Text style={styles.heroPlaceholderTitle}>{isVideo ? "VIDEO STORY" : "THE LATEST, IN BRIEF"}</Text>
            {isVideo && <Text style={styles.playLabel}>OPEN TO PLAY</Text>}
          </View>
        )}

        <View style={styles.storyBody}>
          <View style={styles.storyMeta}>
            <Text style={styles.category}>{article.category || "News"}</Text>
            <Text style={styles.storyCount}>{`${String(index + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}`}</Text>
          </View>
          <Text style={styles.storyTitle} numberOfLines={3}>{article.title}</Text>
          <Text style={styles.storySummary} numberOfLines={6}>{article.summary || article.content}</Text>
          <View style={styles.storyFooter}>
            <View style={styles.byline}>
              <Text style={styles.author} numberOfLines={1}>{article.author || "Valley Express News"}</Text>
              <Text style={styles.date} numberOfLines={1}>{formatDate(article.publishedAt)}</Text>
            </View>
            <View style={styles.actions}>
              <Pressable
                onPress={() => onOpen(article)}
                style={styles.readButton}
                accessibilityRole="button"
                accessibilityLabel={`Read full story: ${article.title}`}
              >
                <Text style={styles.readButtonText}>{isVideo ? "WATCH STORY" : "READ FULL STORY"}</Text>
              </Pressable>
              <Pressable
                onPress={() => onShare(article)}
                style={styles.shareButton}
                accessibilityRole="button"
                accessibilityLabel={`Share: ${article.title}`}
              >
                <Text style={styles.shareButtonText}>SHARE</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}

export default function NewsListScreen() {
  const { height: windowHeight } = useWindowDimensions();
  const [articles, setArticles] = useState([]);
  const [feedHeight, setFeedHeight] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadFeed = useCallback(async () => {
    try {
      const feed = await fetchNewsFeed();
      setArticles(feed);
      setError("");
    } catch (requestError) {
      setError(requestError.message || "Could not load the news feed.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchNewsFeed().then((feed) => {
      if (!active) return;
      setArticles(feed);
      setError("");
    }).catch((requestError) => {
      if (active) setError(requestError.message || "Could not load the news feed.");
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const storyHeight = feedHeight || Math.max(400, windowHeight - 190);

  function refreshFeed() {
    setRefreshing(true);
    loadFeed();
  }

  function retryFeed() {
    setLoading(true);
    loadFeed();
  }

  function openArticle(article) {
    router.push({ pathname: "/article/[slug]", params: { slug: article.slug } });
  }

  function shareArticle(article) {
    Share.share({
      message: `${article.title}\n\n${article.summary}\n\n${article.link}`
    });
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      <View style={styles.header}>
        <View style={styles.brandMark}><Text style={styles.brandMarkText}>V</Text></View>
        <View style={styles.brandCopy}>
          <Text style={styles.brand}>Valley Express</Text>
          <Text style={styles.edition}>THE NEWS, IN BRIEF</Text>
        </View>
        <Pressable onPress={refreshFeed} accessibilityRole="button" disabled={refreshing} style={styles.refreshButton}>
          <Text style={styles.refresh}>{refreshing ? "UPDATING" : "REFRESH"}</Text>
        </Pressable>
      </View>

      <View style={styles.categoryHeader}>
        <Text style={styles.heading}>Top stories</Text>
        <Text style={styles.swipeHint}>SWIPE FOR NEXT</Text>
      </View>
      <View
        style={styles.feedArea}
        onLayout={(event) => setFeedHeight(Math.round(event.nativeEvent.layout.height))}
      >
        {loading && !articles.length ? (
          <View style={styles.centered}>
            <ActivityIndicator size="large" color="#9d2529" />
            <Text style={styles.message}>Loading latest news…</Text>
          </View>
        ) : error && !articles.length ? (
          <View style={styles.centered}>
            <Text style={styles.error}>{error}</Text>
            <Text style={styles.message}>Check the RSS URL and your network connection.</Text>
            <Pressable onPress={retryFeed} style={styles.retryButton} accessibilityRole="button">
              <Text style={styles.retryText}>Try again</Text>
            </Pressable>
          </View>
        ) : error ? (
          <View style={styles.errorBanner}><Text style={styles.error}>{error}</Text></View>
        ) : null}
        {articles.length > 0 || (!loading && !error) ? (
          <FlatList
            data={articles}
            keyExtractor={(item) => item.id}
            showsVerticalScrollIndicator={false}
            pagingEnabled
            disableIntervalMomentum
            getItemLayout={(_, index) => ({
              length: storyHeight,
              offset: storyHeight * index,
              index
            })}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refreshFeed} tintColor="#9d2529" />}
            ListEmptyComponent={<Text style={styles.message}>No news in this category yet.</Text>}
            renderItem={({ item, index }) => (
              <StoryCard
                article={item}
                index={index}
                total={articles.length}
                height={storyHeight}
                onOpen={openArticle}
                onShare={shareArticle}
              />
            )}
          />
        ) : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#f4f2ee"
  },
  header: {
    minHeight: 70,
    paddingHorizontal: 18,
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#d8d4cd",
    backgroundColor: "#fff"
  },
  brandMark: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#9d2529"
  },
  brandMarkText: {
    color: "#fff",
    fontSize: 24,
    fontWeight: "900"
  },
  brandCopy: {
    flex: 1,
    marginLeft: 10
  },
  brand: {
    color: "#201f1d",
    fontSize: 18,
    fontWeight: "900",
    letterSpacing: 0.1
  },
  edition: {
    marginTop: 3,
    color: "#77736d",
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.2
  },
  refreshButton: {
    padding: 8
  },
  refresh: {
    color: "#9d2529",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.6
  },
  categoryHeader: {
    paddingHorizontal: 18,
    paddingTop: 15,
    paddingBottom: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  heading: {
    color: "#201f1d",
    fontSize: 21,
    fontWeight: "900"
  },
  swipeHint: {
    color: "#89847c",
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.7
  },
  feedArea: {
    flex: 1
  },
  storyPage: {
    paddingHorizontal: 14,
    paddingTop: 3,
    paddingBottom: 14
  },
  storyCard: {
    flex: 1,
    overflow: "hidden",
    borderRadius: 16,
    backgroundColor: "#fff",
    elevation: 3,
    shadowColor: "#24211d",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8
  },
  heroImage: {
    width: "100%",
    height: "42%",
    backgroundColor: "#e8e4dc"
  },
  heroPlaceholder: {
    height: "42%",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#242321"
  },
  videoPlaceholder: {
    backgroundColor: "#342427"
  },
  heroEyebrow: {
    color: "#e5b7a9",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.8
  },
  heroPlaceholderTitle: {
    marginTop: 8,
    color: "#fff",
    fontSize: 18,
    fontWeight: "900",
    letterSpacing: 0.7
  },
  playLabel: {
    marginTop: 12,
    color: "#fff",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1
  },
  storyBody: {
    flex: 1,
    paddingHorizontal: 18,
    paddingTop: 15,
    paddingBottom: 14
  },
  storyMeta: {
    marginBottom: 9,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  category: {
    color: "#9d2529",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1,
    textTransform: "uppercase"
  },
  storyCount: {
    color: "#8a867f",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.7
  },
  storyTitle: {
    marginBottom: 9,
    color: "#201f1d",
    fontSize: 25,
    fontWeight: "900",
    lineHeight: 31
  },
  storySummary: {
    flexShrink: 1,
    color: "#4b4944",
    fontSize: 15,
    lineHeight: 22
  },
  storyFooter: {
    marginTop: "auto",
    paddingTop: 10
  },
  byline: {
    marginBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10
  },
  author: {
    flex: 1,
    color: "#55514b",
    fontSize: 11,
    fontWeight: "700"
  },
  date: {
    color: "#89847c",
    fontSize: 10
  },
  actions: {
    flexDirection: "row",
    gap: 9
  },
  readButton: {
    minHeight: 46,
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    backgroundColor: "#9d2529"
  },
  readButtonText: {
    color: "#fff",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.6
  },
  shareButton: {
    minHeight: 46,
    minWidth: 75,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#ded9d1",
    borderRadius: 10,
    backgroundColor: "#fff"
  },
  shareButtonText: {
    color: "#4b4944",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.6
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
  errorBanner: {
    padding: 8
  },
  retryButton: {
    marginTop: 4,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 5,
    backgroundColor: "#201f1d"
  },
  retryText: {
    color: "#fff",
    fontWeight: "700"
  }
});
